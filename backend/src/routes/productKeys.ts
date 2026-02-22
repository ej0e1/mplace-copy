import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireSeller, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

// Upload keys for a product (seller only)
router.post(
  '/products/:productId/keys',
  authenticate,
  requireSeller,
  sanitizeInput,
  [
    body('keys').isString().notEmpty().isLength({ max: 100000 }), // Max 100KB of keys
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { productId } = req.params
      const { keys, variantId } = req.body

      // Verify product belongs to seller
      const product = await prisma.product.findUnique({
        where: { id: productId },
      })

      if (!product) {
        return res.status(404).json({ error: 'Product not found' })
      }

      if (product.sellerId !== req.userId) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      if (product.isDeleted) {
        return res.status(400).json({ error: 'Cannot upload keys to a deleted product' })
      }

      // Validate variant linkage and enforce variant selection for AUTO products with variants
      const activeVariants = await prisma.productVariant.findMany({
        where: { productId, isActive: true },
        select: { id: true },
      })
      const hasVariants = activeVariants.length > 0

      if (product.deliveryType === 'AUTO' && hasVariants && !variantId) {
        return res.status(400).json({ error: 'Variant selection is required for AUTO products with variants' })
      }

      if (variantId) {
        const belongsToProduct = activeVariants.some((v) => v.id === variantId)
        if (!belongsToProduct) {
          return res.status(400).json({ error: 'Invalid variant selected for this product' })
        }
      }

      // Process keys: split, trim, deduplicate
      const keyLines: string[] = keys
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0)

      const uniqueKeys: string[] = Array.from(new Set(keyLines))

      if (uniqueKeys.length === 0) {
        return res.status(400).json({ error: 'No valid keys provided' })
      }

      // Avoid long-running transactions (causes P2028 in serverless/pooled environments)
      // 1. Find existing keys to skip duplicates (chunk to avoid query limits)
      const existingSet = new Set<string>()
      const CHUNK = 1000
      for (let i = 0; i < uniqueKeys.length; i += CHUNK) {
        const chunk = uniqueKeys.slice(i, i + CHUNK)
        const existingKeys = await prisma.productKey.findMany({
          where: { productId, variantId: variantId || null, keyValue: { in: chunk } },
          select: { keyValue: true },
        })
        existingKeys.forEach((k) => existingSet.add(k.keyValue))
      }
      const toInsert = uniqueKeys.filter((k) => !existingSet.has(k))
      const skippedKeys = uniqueKeys.filter((k) => existingSet.has(k))

      // 2. Bulk insert new keys (no transaction - single fast operation)
      let insertedKeys: string[] = []
      if (toInsert.length > 0) {
        const BATCH_SIZE = 500
        for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
          const batch = toInsert.slice(i, i + BATCH_SIZE)
          await prisma.productKey.createMany({
            data: batch.map((keyValue) => ({
              productId,
              variantId: variantId || null,
              keyValue,
              status: 'available',
            })),
          })
          insertedKeys = insertedKeys.concat(batch)
        }
      }

      // 3. Update stock
      const availableKeysCount = await prisma.productKey.count({
        where: { productId, status: 'available' },
      })

      // Update individual variant stock if applicable
      if (variantId) {
        const variantKeyCount = await prisma.productKey.count({
          where: { productId, variantId, status: 'available' },
        })
        await prisma.productVariant.update({
          where: { id: variantId },
          data: { stock: variantKeyCount },
        })
      }

      await prisma.product.update({
        where: { id: productId },
        data: { stock: availableKeysCount },
      })

      res.json({
        success: true,
        inserted: insertedKeys.length,
        skipped: skippedKeys.length,
        insertedKeys,
        skippedKeys,
        message: `Successfully added ${insertedKeys.length} keys. ${skippedKeys.length} duplicate keys were skipped.`,
      })
    } catch (error: any) {
      console.error('Upload keys error:', error)
      res.status(500).json({ error: error.message || 'Failed to upload keys' })
    }
  }
)


// Get keys for a product (seller or admin)
router.get('/products/:productId/keys', authenticate, async (req: AuthRequest, res) => {
  try {
    const { productId } = req.params

    // Verify product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    })

    if (!product) {
      return res.status(404).json({ error: 'Product not found' })
    }

    // Allow if admin or owner
    if (!req.isAdmin && product.sellerId !== req.userId) {
      return res.status(403).json({ error: 'Not authorized' })
    }

    const keys = await prisma.productKey.findMany({
      where: { productId },
      include: {
        variant: true,
        orderItem: {
          include: {
            order: {
              select: {
                id: true,
                buyer: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Mask keys for non-admin users
    const sanitizedKeys = keys.map((key) => {
      if (req.isAdmin) return key

      // Mask key value: show first 4 chars, mask the rest
      const maskedValue = key.keyValue.length > 8
        ? `${key.keyValue.substring(0, 4)}...${key.keyValue.slice(-4)}`
        : '********'

      return {
        ...key,
        keyValue: maskedValue
      }
    })

    res.json(sanitizedKeys)
  } catch (error) {
    console.error('Get keys error:', error)
    res.status(500).json({ error: 'Failed to fetch keys' })
  }
})

// Update a key (Admin only)
router.put('/keys/:keyId', authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.isAdmin) {
      return res.status(403).json({ error: 'Admin access required' })
    }

    const { keyId } = req.params
    const { keyValue, status } = req.body

    const key = await prisma.productKey.findUnique({
      where: { id: keyId },
    })

    if (!key) {
      return res.status(404).json({ error: 'Key not found' })
    }

    // Check for duplicates if changing value
    if (keyValue && keyValue !== key.keyValue) {
      const existing = await prisma.productKey.findFirst({
        where: {
          productId: key.productId,
          variantId: key.variantId,
          keyValue,
        },
      })
      if (existing) {
        return res.status(400).json({ error: 'Key value already exists for this product' })
      }
    }

    const updatedKey = await prisma.productKey.update({
      where: { id: keyId },
      data: {
        keyValue: keyValue || undefined,
        status: status || undefined,
      },
    })

    // If status changed to/from 'available', update stock
    if (status && status !== key.status) {
      const availableKeysCount = await prisma.productKey.count({
        where: {
          productId: key.productId,
          status: 'available',
        },
      })
      await prisma.product.update({
        where: { id: key.productId },
        data: { stock: availableKeysCount },
      })

      if (key.variantId) {
        const variantKeyCount = await prisma.productKey.count({
          where: { productId: key.productId, variantId: key.variantId, status: 'available' },
        })
        await prisma.productVariant.update({
          where: { id: key.variantId },
          data: { stock: variantKeyCount },
        })
      }
    }

    res.json(updatedKey)
  } catch (error) {
    console.error('Update key error:', error)
    res.status(500).json({ error: 'Failed to update key' })
  }
})

// Delete a key (Admin or Seller if unsold)
router.delete('/keys/:keyId', authenticate, async (req: AuthRequest, res) => {
  try {
    const { keyId } = req.params

    const key = await prisma.productKey.findUnique({
      where: { id: keyId },
      include: { product: true },
    })

    if (!key) {
      return res.status(404).json({ error: 'Key not found' })
    }

    // Permission check
    // 1. Admin can always delete
    // 2. Seller can delete ONLY if it's their product AND key is available (not sold)
    if (!req.isAdmin) {
      if (key.product.sellerId !== req.userId) {
        return res.status(403).json({ error: 'Not authorized' })
      }
      if (key.status !== 'available') {
        return res.status(403).json({ error: 'Cannot delete sold keys. Please contact support.' })
      }
    }

    // Delete in transaction to update stock
    await prisma.$transaction(async (tx) => {
      await tx.productKey.delete({
        where: { id: keyId },
      })

      const availableKeysCount = await tx.productKey.count({
        where: {
          productId: key.productId,
          status: 'available',
        },
      })

      await tx.product.update({
        where: { id: key.productId },
        data: { stock: availableKeysCount },
      })

      // Update variant stock if applicable
      if (key.variantId) {
        const variantKeyCount = await tx.productKey.count({
          where: {
            productId: key.productId,
            variantId: key.variantId,
            status: 'available',
          },
        })
        await tx.productVariant.update({
          where: { id: key.variantId },
          data: { stock: variantKeyCount },
        })
      }
    })

    res.json({ success: true, message: 'Key deleted successfully' })
  } catch (error) {
    console.error('Delete key error:', error)
    res.status(500).json({ error: 'Failed to delete key' })
  }
})

// Bulk delete inventory keys (Seller/Admin)
router.delete(
  '/inventory/bulk-delete',
  authenticate,
  requireSeller,
  sanitizeInput,
  [
    body('ids').isArray({ min: 1, max: 1000 }),
    body('ids.*').isString().notEmpty(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { ids } = req.body as { ids: string[] }

      const keysToDelete = await prisma.productKey.findMany({
        where: {
          id: { in: ids },
          product: { sellerId: req.userId! },
        },
        select: {
          id: true,
          productId: true,
        },
      })

      if (keysToDelete.length === 0) {
        return res.json({ success: true, deleted: 0, message: 'No matching keys found' })
      }

      const productIds = Array.from(new Set(keysToDelete.map((k) => k.productId)))
      const deletableIds = keysToDelete.map((k) => k.id)

      const result = await prisma.$transaction(async (tx) => {
        const deleted = await tx.productKey.deleteMany({
          where: { id: { in: deletableIds } },
        })

        for (const productId of productIds) {
          const availableKeysCount = await tx.productKey.count({
            where: {
              productId,
              status: 'available',
            },
          })

          await tx.product.update({
            where: { id: productId },
            data: { stock: availableKeysCount },
          })

          // Update variant stocks for this product
          const variants = await tx.productVariant.findMany({
            where: { productId },
          })
          for (const variant of variants) {
            const variantKeyCount = await tx.productKey.count({
              where: {
                productId,
                variantId: variant.id,
                status: 'available',
              },
            })
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { stock: variantKeyCount },
            })
          }
        }

        return deleted
      })

      res.json({
        success: true,
        deleted: result.count,
        message: `Deleted ${result.count} key(s)`,
      })
    } catch (error) {
      console.error('Bulk delete keys error:', error)
      res.status(500).json({ error: 'Failed to bulk delete keys' })
    }
  }
)

// Delete all sold keys for a product (Seller/Admin)
router.delete(
  '/inventory/delete-sold',
  authenticate,
  requireSeller,
  sanitizeInput,
  [body('productId').isString().notEmpty()],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { productId } = req.body as { productId: string }

      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { id: true, sellerId: true },
      })

      if (!product) {
        return res.status(404).json({ error: 'Product not found' })
      }

      if (product.sellerId !== req.userId) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      const deleted = await prisma.productKey.deleteMany({
        where: {
          productId,
          status: 'sold',
          product: { sellerId: req.userId! },
        },
      })

      // Keep stock synced to available keys (sold deletions won't usually change this,
      // but this guarantees consistency).
      const availableKeysCount = await prisma.productKey.count({
        where: {
          productId,
          status: 'available',
        },
      })

      await prisma.product.update({
        where: { id: productId },
        data: { stock: availableKeysCount },
      })

      res.json({
        success: true,
        deleted: deleted.count,
        message: `Deleted ${deleted.count} sold key(s)`,
      })
    } catch (error) {
      console.error('Delete sold keys error:', error)
      res.status(500).json({ error: 'Failed to delete sold keys' })
    }
  }
)

export default router
