import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireSeller, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

// Upload keys for a product (seller only)
router.post(
  '/:productId/keys',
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
      const { keys } = req.body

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

      // Process keys: split, trim, deduplicate
      const keyLines: string[] = keys
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0)

      const uniqueKeys: string[] = Array.from(new Set(keyLines))

      if (uniqueKeys.length === 0) {
        return res.status(400).json({ error: 'No valid keys provided' })
      }

      // Insert keys in transaction
      const result = await prisma.$transaction(async (tx) => {
        const insertedKeys = []
        const skippedKeys = []

        for (const keyValue of uniqueKeys) {
          try {
            // Check if key already exists for this product
            const existing = await tx.productKey.findUnique({
              where: {
                productId_keyValue: {
                  productId,
                  keyValue,
                },
              },
            })

            if (existing) {
              skippedKeys.push(keyValue)
              continue
            }

            const key = await tx.productKey.create({
              data: {
                productId,
                keyValue,
                status: 'available',
              },
            })

            insertedKeys.push(key)
          } catch (error: any) {
            // Handle unique constraint violation
            if (error.code === 'P2002') {
              skippedKeys.push(keyValue)
            } else {
              throw error
            }
          }
        }

        // Update product stock to match available keys count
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

        return { insertedKeys, skippedKeys }
      })

      res.json({
        success: true,
        inserted: result.insertedKeys.length,
        skipped: result.skippedKeys.length,
        insertedKeys: result.insertedKeys.map((k: any) => k.keyValue),
        skippedKeys: result.skippedKeys,
        message: `Successfully added ${result.insertedKeys.length} keys. ${result.skippedKeys.length} duplicate keys were skipped.`,
      })
    } catch (error: any) {
      console.error('Upload keys error:', error)
      res.status(500).json({ error: error.message || 'Failed to upload keys' })
    }
  }
)

// Get keys for a product (seller only)
router.get('/:productId/keys', authenticate, requireSeller, async (req: AuthRequest, res) => {
  try {
    const { productId } = req.params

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

    const keys = await prisma.productKey.findMany({
      where: { productId },
      include: {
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

    res.json(keys)
  } catch (error) {
    console.error('Get keys error:', error)
    res.status(500).json({ error: 'Failed to fetch keys' })
  }
})

// Get key statistics for a product
router.get('/:productId/keys/stats', authenticate, requireSeller, async (req: AuthRequest, res) => {
  try {
    const { productId } = req.params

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

    const [available, sold, total] = await Promise.all([
      prisma.productKey.count({
        where: { productId, status: 'available' },
      }),
      prisma.productKey.count({
        where: { productId, status: 'sold' },
      }),
      prisma.productKey.count({
        where: { productId },
      }),
    ])

    res.json({ available, sold, total })
  } catch (error) {
    console.error('Get key stats error:', error)
    res.status(500).json({ error: 'Failed to fetch key statistics' })
  }
})

export default router
