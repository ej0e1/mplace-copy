import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

// Get cart for authenticated user
router.get('/', authenticate, sanitizeInput, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                price: true,
                imageUrl: true,
                stock: true,
                requireEmail: true,
                requireWhatsapp: true,
                requireContactAfterPayment: true,
                contactInstruction: true,
              },
            },
          },
        },
      },
    })

    const items = (cart?.items || []).map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      product: item.product
        ? {
            id: item.product.id,
            title: item.product.title,
            price: Number(item.product.price),
            imageUrl: item.product.imageUrl || undefined,
            stock: item.product.stock,
            requireEmail: item.product.requireEmail,
            requireWhatsapp: item.product.requireWhatsapp,
            requireContactAfterPayment: item.product.requireContactAfterPayment,
            contactInstruction: item.product.contactInstruction,
          }
        : undefined,
    }))

    res.json({ items })
  } catch (error) {
    console.error('Get cart error:', error)
    res.status(500).json({ error: 'Failed to get cart' })
  }
})

// Replace cart items for authenticated user
router.put(
  '/',
  authenticate,
  sanitizeInput,
  body('items').isArray(),
  async (req: AuthRequest, res) => {
    try {
      const userId = req.userId
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' })
      }

      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const incomingItems = Array.isArray(req.body.items) ? req.body.items : []

      const quantityByProduct = new Map<string, number>()
      for (const item of incomingItems) {
        if (!item?.productId || typeof item.quantity !== 'number') continue
        if (item.quantity <= 0) continue
        const current = quantityByProduct.get(item.productId) || 0
        quantityByProduct.set(item.productId, current + item.quantity)
      }

      const productIds = Array.from(quantityByProduct.keys())
      const existingProducts = productIds.length
        ? await prisma.product.findMany({
            where: { id: { in: productIds }, isActive: true },
            select: { id: true },
          })
        : []
      const validProductIds = new Set(existingProducts.map((p) => p.id))

      const items = Array.from(quantityByProduct.entries())
        .filter(([productId]) => validProductIds.has(productId))
        .map(([productId, quantity]) => ({ productId, quantity }))

      const cart = await prisma.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
      })

      await prisma.$transaction(async (tx) => {
        const keepProductIds = items.map((item) => item.productId)

        // Remove rows that no longer exist in the incoming cart payload.
        await tx.cartItem.deleteMany({
          where: {
            cartId: cart.id,
            ...(keepProductIds.length > 0
              ? { productId: { notIn: keepProductIds } }
              : {}),
          },
        })

        // Upsert each cart row to avoid createMany unique race conditions under concurrent requests.
        for (const item of items) {
          await tx.cartItem.upsert({
            where: {
              cartId_productId: {
                cartId: cart.id,
                productId: item.productId,
              },
            },
            update: {
              quantity: item.quantity,
            },
            create: {
              cartId: cart.id,
              productId: item.productId,
              quantity: item.quantity,
            },
          })
        }
      })

      const updatedCart = await prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  title: true,
                  price: true,
                  imageUrl: true,
                  stock: true,
                  requireEmail: true,
                  requireWhatsapp: true,
                  requireContactAfterPayment: true,
                  contactInstruction: true,
                },
              },
            },
          },
        },
      })

      const responseItems = (updatedCart?.items || []).map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        product: item.product
          ? {
              id: item.product.id,
              title: item.product.title,
              price: Number(item.product.price),
              imageUrl: item.product.imageUrl || undefined,
              stock: item.product.stock,
              requireEmail: item.product.requireEmail,
              requireWhatsapp: item.product.requireWhatsapp,
              requireContactAfterPayment: item.product.requireContactAfterPayment,
              contactInstruction: item.product.contactInstruction,
            }
          : undefined,
      }))

      res.json({ items: responseItems })
    } catch (error) {
      console.error('Update cart error:', error)
      res.status(500).json({ error: 'Failed to update cart' })
    }
  }
)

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
          requireEmail: product.requireEmail,
          requireWhatsapp: product.requireWhatsapp,
          requireContactAfterPayment: product.requireContactAfterPayment,
          contactInstruction: product.contactInstruction,
        },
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
