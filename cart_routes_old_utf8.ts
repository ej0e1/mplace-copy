import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

// Validate cart items (check stock, prices)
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
