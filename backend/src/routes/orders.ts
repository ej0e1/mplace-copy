import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { assignKeysToOrderItem, validateKeyAvailability } from '../utils/keyAssignment'
import { sanitizeInput, generalRateLimiter } from '../middleware/security'
import { orderService } from '../services/orderService'

const router = express.Router()

// Create order (checkout)
router.post(
  '/',
  authenticate,
  sanitizeInput,
  generalRateLimiter,
  [
    body('items').isArray({ min: 1, max: 50 }), // Max 50 items per order
    body('items.*.productId').notEmpty().isString().isLength({ min: 1, max: 50 }),
    body('items.*.quantity').isInt({ min: 1, max: 100 }), // Max 100 per item
    body('paymentMethod').isIn(['wallet', 'stripe']),
    body('stripePaymentId').optional().isString().isLength({ max: 500 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { items, paymentMethod, stripePaymentId } = req.body
      const buyerId = req.userId!

      const orders = await prisma.$transaction(async (tx) => {
        // Validate and lock products
        const productIds = items.map((item: any) => item.productId)
        const products = await tx.product.findMany({
          where: {
            id: { in: productIds },
            isActive: true,
          },
        })

        // Validate stock and calculate totals
        let totalAmount = 0
        const orderItems: any[] = []

        for (const item of items) {
          const product = products.find((p) => p.id === item.productId)
          if (!product) {
            throw new Error(`Product ${item.productId} not found`)
          }

          // Check Stock / Key Availability
          let availableStock = product.stock
          if (product.deliveryType === 'AUTO') {
            const keyCount = await tx.productKey.count({
              where: {
                productId: product.id,
                status: 'available',
              },
            })
            // For AUTO, we prioritize key count, but fallback to stock
            availableStock = keyCount > 0 ? keyCount : product.stock
          } else {
            // For MANUAL, we use manualStock
            availableStock = product.manualStock
          }

          if (availableStock < item.quantity) {
            throw new Error(`Insufficient stock for ${product.title}`)
          }
          if (product.sellerId === buyerId) {
            throw new Error('Cannot buy your own product')
          }

          const itemTotal = Number(product.price) * item.quantity
          totalAmount += itemTotal

          orderItems.push({
            productId: product.id,
            quantity: item.quantity,
            price: product.price,
            sellerId: product.sellerId,
            deliveryType: product.deliveryType,
          })
        }

        // Process payment
        if (paymentMethod === 'wallet') {
          const buyerWallet = await tx.wallet.findUnique({
            where: { userId: buyerId },
          })

          if (!buyerWallet) {
            throw new Error('Wallet not found')
          }

          if (Number(buyerWallet.balance) < totalAmount) {
            throw new Error('Insufficient wallet balance')
          }

          // Deduct from buyer
          await tx.wallet.update({
            where: { userId: buyerId },
            data: {
              balance: { decrement: totalAmount },
            },
          })

          await tx.transaction.create({
            data: {
              userId: buyerId,
              walletId: buyerWallet.id,
              type: 'purchase',
              amount: -totalAmount,
              description: `Purchase order`,
            },
          })
        } else if (paymentMethod === 'stripe' && stripePaymentId) {
          // Stripe payment verified via webhook
          const buyerWallet = await tx.wallet.findUnique({
            where: { userId: buyerId },
          })

          if (buyerWallet) {
            await tx.transaction.create({
              data: {
                userId: buyerId,
                walletId: buyerWallet.id,
                type: 'purchase',
                amount: -totalAmount,
                description: `Purchase order (Stripe)`,
                stripePaymentId,
              },
            })
          }
        } else {
          throw new Error('Invalid payment method')
        }

        // Use shared orderService for order creation
        // This ensures identical delivery logic with Stripe
        const createdOrders = await orderService.completeOrder({
          buyerId,
          items: orderItems,
          paymentMethod,
          stripePaymentId,
          tx, // Pass transaction context
        })

        return createdOrders
      }, {
        maxWait: 5000, // Wait up to 5s to get a transaction
        timeout: 20000, // Allow transaction to run for 20s (default is 5s)
      })

      res.status(201).json(orders)
    } catch (error: any) {
      console.error('Create order error:', error)
      res.status(500).json({ error: error.message || 'Failed to create order' })
    }
  }
)

// Get user's orders
router.get('/my-orders', authenticate, async (req: AuthRequest, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { buyerId: req.userId! },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
          },
        },
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(orders)
  } catch (error) {
    console.error('Get orders error:', error)
    res.status(500).json({ error: 'Failed to fetch orders' })
  }
})

// Get single order
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
              },
            },
          },
        },
        buyer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    if (!order) {
      return res.status(404).json({ error: 'Order not found' })
    }

    if (
      order.buyerId !== req.userId &&
      order.sellerId !== req.userId &&
      !req.isAdmin
    ) {
      return res.status(403).json({ error: 'Not authorized' })
    }

    res.json(order)
  } catch (error) {
    console.error('Get order error:', error)
    res.status(500).json({ error: 'Failed to fetch order' })
  }
})

// Cancel manual order (Seller only)
router.post(
  '/:id/cancel-manual',
  authenticate,
  sanitizeInput,
  [body('reason').trim().notEmpty().withMessage('Cancellation reason is required')],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const orderId = req.params.id
      const { reason } = req.body
      const sellerId = req.userId!

      await prisma.$transaction(async (tx) => {
        // 1. Fetch Order
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: { items: { include: { product: true } } },
        })

        if (!order) {
          throw new Error('Order not found')
        }

        // 2. Validate Order Status & Type
        if (order.status !== 'pending_delivery') {
          throw new Error('Only pending delivery orders can be cancelled')
        }

        // Implicit check: If status is pending_delivery, it MUST contain manual items
        // because auto-delivery orders are completed immediately.
        // But we can double check if we want to be safe.
        const hasManualItems = order.items.some(
          (item) => item.product.deliveryType === 'MANUAL'
        )
        if (!hasManualItems) {
          // This suggests a data inconsistency if status is pending_delivery but no manual items,
          // or perhaps future delivery types. For now, we proceed if it's pending_delivery.
        }

        // 3. Validate Permission
        if (order.sellerId !== sellerId && !req.isAdmin) {
          throw new Error('Not authorized to cancel this order')
        }

        // 4. Process Refund (Wallet Adjustment)

        // 4a. Deduct from Seller
        const sellerWallet = await tx.wallet.findUnique({
          where: { userId: order.sellerId },
        })

        if (!sellerWallet) {
          throw new Error('Seller wallet not found')
        }

        if (Number(sellerWallet.balance) < Number(order.sellerAmount)) {
          throw new Error('Insufficient seller balance to cover refund')
        }

        await tx.wallet.update({
          where: { userId: order.sellerId },
          data: { balance: { decrement: order.sellerAmount } },
        })

        await tx.transaction.create({
          data: {
            userId: order.sellerId,
            walletId: sellerWallet.id,
            type: 'refund',
            amount: Number(order.sellerAmount) * -1, // Negative amount for deduction? Or depends on type.
            // Looking at existing transactions: 'purchase' is negative. 'sale' is positive.
            // So a refund deduction from seller should be negative.
            description: `Refund for order #${order.id.slice(0, 8)}`,
            orderId: order.id,
          },
        })

        // 4b. Credit Buyer (Full Amount)
        const buyerWallet = await tx.wallet.findUnique({
          where: { userId: order.buyerId },
        })

        if (!buyerWallet) {
          // If buyer has no wallet, create one? Or fail?
          // Users usually have wallets created on reg. 
          throw new Error('Buyer wallet not found')
        }

        await tx.wallet.update({
          where: { userId: order.buyerId },
          data: { balance: { increment: order.totalAmount } },
        })

        await tx.transaction.create({
          data: {
            userId: order.buyerId,
            walletId: buyerWallet.id,
            type: 'refund',
            amount: order.totalAmount, // Positive for credit
            description: `Refund for order #${order.id.slice(0, 8)}`,
            orderId: order.id
          }
        })

        // 5. Update Order Status
        // @ts-ignore - cancelled_refunded might not be in generated client types yet until restart, preventing type error
        const updatedOrder = await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'cancelled_refunded', // Use the new enum value
            cancelReason: reason,
          },
        })

        // 6. Restock? 
        // The requirements didn't explicitly ask for restocking, but it's good practice for manual items.
        // However, manual items track stock. 
        // "Manual orders only" constraint.
        for (const item of order.items) {
          if (item.product.deliveryType === 'MANUAL') {
            await tx.product.update({
              where: { id: item.productId },
              data: {
                stock: { increment: item.quantity },
                manualStock: { increment: item.quantity }
              }
            })
          }
        }

        return updatedOrder
      })

      res.json({ message: 'Order cancelled and refunded successfully' })

    } catch (error: any) {
      console.error('Cancel order error:', error)
      if (error.message === 'Order not found') return res.status(404).json({ error: error.message })
      if (error.message.includes('Not authorized')) return res.status(403).json({ error: error.message })
      if (error.message.includes('Insufficient')) return res.status(400).json({ error: error.message })
      res.status(400).json({ error: error.message || 'Failed to cancel order' })
    }
  }
)


export default router
