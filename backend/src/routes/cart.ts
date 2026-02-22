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
            variant: true,
          },
        },
      },
    })

    const items = (cart?.items || []).map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      product: item.product
        ? {
          id: item.product.id,
          title: item.product.title,
          price: item.variant ? Number(item.variant.price) : Number(item.product.price),
          imageUrl: item.product.imageUrl || undefined,
          stock: item.variant ? item.variant.stock : item.product.stock,
          requireEmail: item.product.requireEmail,
          requireWhatsapp: item.product.requireWhatsapp,
          requireContactAfterPayment: item.product.requireContactAfterPayment,
          contactInstruction: item.product.contactInstruction,
          variantName: item.variant?.variantName,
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

      const quantityByItem = new Map<string, { productId: string; variantId: string | null; quantity: number }>()

      for (const item of incomingItems) {
        if (!item?.productId || typeof item.quantity !== 'number') continue
        if (item.quantity <= 0) continue
        const variantId = item.variantId || null
        const key = `${item.productId}_${variantId || 'base'}`

        const current = quantityByItem.get(key)?.quantity || 0
        quantityByItem.set(key, { productId: item.productId, variantId, quantity: current + item.quantity })
      }

      const itemsArray = Array.from(quantityByItem.values())
      const productIds = Array.from(new Set(itemsArray.map(i => i.productId)))

      const existingProducts = productIds.length
        ? await prisma.product.findMany({
          where: { id: { in: productIds }, isActive: true },
          select: { id: true },
        })
        : []
      const validProductIds = new Set(existingProducts.map((p) => p.id))

      const validItems = itemsArray.filter((item) => validProductIds.has(item.productId))

      const cart = await prisma.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
      })

      await prisma.$transaction(async (tx) => {
        // Clear old items and insert all valid ones
        await tx.cartItem.deleteMany({
          where: { cartId: cart.id },
        })

        if (validItems.length > 0) {
          await tx.cartItem.createMany({
            data: validItems.map(item => ({
              cartId: cart.id,
              productId: item.productId,
              variantId: item.variantId,
              quantity: item.quantity
            }))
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
              variant: true,
            },
          },
        },
      })

      const responseItems = (updatedCart?.items || []).map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        product: item.product
          ? {
            id: item.product.id,
            title: item.product.title,
            price: item.variant ? Number(item.variant.price) : Number(item.product.price),
            imageUrl: item.product.imageUrl || undefined,
            stock: item.variant ? item.variant.stock : item.product.stock,
            requireEmail: item.product.requireEmail,
            requireWhatsapp: item.product.requireWhatsapp,
            requireContactAfterPayment: item.product.requireContactAfterPayment,
            contactInstruction: item.product.contactInstruction,
            variantName: item.variant?.variantName,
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

    const productIds = Array.from(new Set(items.map((item: any) => item.productId)))
    const products = await prisma.product.findMany({
      where: {
        id: { in: productIds },
        isActive: true,
      },
      include: { variants: true }
    })

    const validatedItems = items.map((item: any) => {
      const product = products.find((p) => p.id === item.productId)

      if (!product) {
        return { ...item, error: 'Product not found', valid: false }
      }

      const variant = item.variantId ? product.variants.find(v => v.id === item.variantId) : null
      const activeStock = variant ? variant.stock : product.stock
      const activePrice = variant ? Number(variant.price) : Number(product.price)

      if (activeStock < item.quantity) {
        return {
          ...item,
          error: 'Insufficient stock',
          valid: false,
          availableStock: activeStock,
        }
      }
      return {
        ...item,
        product: {
          id: product.id,
          title: product.title,
          price: activePrice,
          stock: activeStock,
          requireEmail: product.requireEmail,
          requireWhatsapp: product.requireWhatsapp,
          requireContactAfterPayment: product.requireContactAfterPayment,
          contactInstruction: product.contactInstruction,
          variantName: variant?.variantName,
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
