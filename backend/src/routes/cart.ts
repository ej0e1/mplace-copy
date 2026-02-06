import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

// Get user's cart
router.get('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const items = await prisma.cartItem.findMany({
      where: { userId: req.userId! },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            price: true,
            stock: true,
            imageUrl: true,
            seller: {
              select: {
                preferredCurrency: true,
              },
            },
          },
        },
      },
    })

    const formattedItems = items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      product: {
        ...item.product,
        price: Number(item.product.price),
        sellerCurrency: item.product.seller.preferredCurrency || 'USD',
      },
    }))

    res.json(formattedItems)
  } catch (error) {
    console.error('Fetch cart error:', error)
    res.status(500).json({ error: 'Failed to fetch cart' })
  }
})

// Sync entire cart (typically on login)
router.post('/sync', authenticate, sanitizeInput, async (req: AuthRequest, res) => {
  try {
    const { items } = req.body

    if (!Array.isArray(items)) {
      return res.status(400).json({ error: 'Invalid items format' })
    }

    // Use a transaction to clear and re-add items
    await prisma.$transaction(async (tx) => {
      // Clear existing
      await tx.cartItem.deleteMany({
        where: { userId: req.userId! },
      })

      // Add new items
      if (items.length > 0) {
        await tx.cartItem.createMany({
          data: items.map((item: any) => ({
            userId: req.userId!,
            productId: item.productId,
            quantity: item.quantity,
          })),
        })
      }
    })

    res.json({ message: 'Cart synced successfully' })
  } catch (error) {
    console.error('Sync cart error:', error)
    res.status(500).json({ error: 'Failed to sync cart' })
  }
})

// Add or update an item
router.post('/item', authenticate, sanitizeInput, async (req: AuthRequest, res) => {
  try {
    const { productId, quantity } = req.body

    if (!productId || typeof quantity !== 'number') {
      return res.status(400).json({ error: 'Product ID and quantity are required' })
    }

    const cartItem = await prisma.cartItem.upsert({
      where: {
        userId_productId: {
          userId: req.userId!,
          productId,
        },
      },
      update: { quantity },
      create: {
        userId: req.userId!,
        productId,
        quantity,
      },
    })

    res.json(cartItem)
  } catch (error) {
    console.error('Update cart item error:', error)
    res.status(500).json({ error: 'Failed to update cart item' })
  }
})

// Remove an item
router.delete('/item/:productId', authenticate, async (req: AuthRequest, res) => {
  try {
    const { productId } = req.params

    await prisma.cartItem.delete({
      where: {
        userId_productId: {
          userId: req.userId!,
          productId,
        },
      },
    })

    res.json({ message: 'Item removed' })
  } catch (error) {
    console.error('Remove cart item error:', error)
    res.status(500).json({ error: 'Failed to remove item' })
  }
})

// Clear cart
router.delete('/', authenticate, async (req: AuthRequest, res) => {
  try {
    await prisma.cartItem.deleteMany({
      where: { userId: req.userId! },
    })

    res.json({ message: 'Cart cleared' })
  } catch (error) {
    console.error('Clear cart error:', error)
    res.status(500).json({ error: 'Failed to clear cart' })
  }
})

// Validate cart items (kept for backward compatibility or direct validation)
router.post('/validate', authenticate, sanitizeInput, async (req: AuthRequest, res) => {
  try {
    const { items } = req.body

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Invalid cart items' })
    }

    const productIds = items.map((item: any) => item.productId)
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        isActive: true,
      },
      include: {
        seller: {
          select: {
            preferredCurrency: true,
          },
        },
      },
    })

    const validatedItems = items.map((item: any) => {
      const product = products.find((p) => p.id === item.productId)
      if (!product) {
        return { ...item, error: 'Product not found', valid: false }
      }
      if (product.stock < item.quantity) {
        return {
          ...item,
          error: 'Insufficient stock',
          valid: false,
          availableStock: product.stock,
        }
      }
      return {
        ...item,
        product: {
          id: product.id,
          title: product.title,
          price: Number(product.price),
          stock: product.stock,
        },
        sellerCurrency: product.seller.preferredCurrency || 'USD',
        valid: true,
      }
    })

    const total = validatedItems.reduce((sum: number, item: any) => {
      if (item.valid && item.product) {
        return sum + item.product.price * item.quantity
      }
      return sum
    }, 0)

    const allValid = validatedItems.every((item: any) => item.valid)

    res.json({
      items: validatedItems,
      total,
      valid: allValid,
    })
  } catch (error) {
    console.error('Validate cart error:', error)
    res.status(500).json({ error: 'Failed to validate cart' })
  }
})

export default router
