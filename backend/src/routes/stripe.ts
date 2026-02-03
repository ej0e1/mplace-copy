import express from 'express'
import Stripe from 'stripe'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { assignKeysToOrderItem, validateKeyAvailability } from '../utils/keyAssignment'

const router = express.Router()

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
})

// Create checkout session for adding funds
router.post(
  '/create-checkout',
  authenticate,
  sanitizeInput,
  [body('amount').isFloat({ min: 1, max: 10000 })],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { amount } = req.body
      const amountInCents = Math.round(parseFloat(amount) * 100)

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Add Funds to Wallet',
              },
              unit_amount: amountInCents,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${process.env.FRONTEND_URL}/dashboard?success=true`,
        cancel_url: `${process.env.FRONTEND_URL}/dashboard?canceled=true`,
        metadata: {
          userId: req.userId!,
          type: 'wallet_deposit',
        },
      })

      res.json({ sessionId: session.id, url: session.url })
    } catch (error: any) {
      console.error('Create checkout error:', error)
      res.status(500).json({ error: error.message || 'Failed to create checkout' })
    }
  }
)

// Create checkout for order payment
router.post(
  '/create-order-checkout',
  authenticate,
  sanitizeInput,
  [
    body('amount').isFloat({ min: 0.01, max: 999999.99 }),
    body('orderData').notEmpty().isObject(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { amount, orderData } = req.body
      const amountInCents = Math.round(parseFloat(amount) * 100)

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Marketplace Purchase',
              },
              unit_amount: amountInCents,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${process.env.FRONTEND_URL}/dashboard?payment=success`,
        cancel_url: `${process.env.FRONTEND_URL}/cart?canceled=true`,
        metadata: {
          userId: req.userId!,
          type: 'order_payment',
          orderData: JSON.stringify(orderData),
        },
      })

      res.json({ sessionId: session.id, url: session.url })
    } catch (error: any) {
      console.error('Create order checkout error:', error)
      res.status(500).json({ error: error.message || 'Failed to create checkout' })
    }
  }
)

// Stripe webhook (no rate limiting or sanitization - Stripe handles security)
router.post('/webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
  const sig = req.headers['stripe-signature']!

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message)
    return res.status(400).send(`Webhook Error: ${err.message}`)
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session

      if (session.metadata?.type === 'wallet_deposit' && session.metadata?.userId) {
        const userId = session.metadata.userId
        const amount = (session.amount_total || 0) / 100

        await prisma.$transaction(async (tx) => {
          const wallet = await tx.wallet.findUnique({
            where: { userId },
          })

          if (!wallet) {
            throw new Error('Wallet not found')
          }

          await tx.wallet.update({
            where: { userId },
            data: {
              balance: { increment: amount },
            },
          })

          await tx.transaction.create({
            data: {
              userId,
              walletId: wallet.id,
              type: 'deposit',
              amount,
              description: 'Wallet deposit via Stripe',
              stripePaymentId: session.payment_intent as string,
            },
          })
        })
      } else if (session.metadata?.type === 'order_payment' && session.metadata?.userId) {
        const userId = session.metadata.userId
        const orderData = JSON.parse(session.metadata.orderData || '{}')

        // Create order using the order creation logic
        // This should match the order creation route
        const { items } = orderData

        await prisma.$transaction(async (tx) => {
          const productIds = items.map((item: any) => item.productId)
          const products = await tx.product.findMany({
            where: {
              id: { in: productIds },
              isActive: true,
            },
          })

          let totalAmount = 0
          const orderItems: any[] = []

          for (const item of items) {
            const product = products.find((p) => p.id === item.productId)
            if (!product) {
              throw new Error('Product not found')
            }

            // Check key availability (if product uses keys)
            const keyCount = await tx.productKey.count({
              where: {
                productId: product.id,
                status: 'available',
              },
            })

            // Use key count if available, otherwise fall back to stock
            const availableStock = keyCount > 0 ? keyCount : product.stock

            if (availableStock < item.quantity) {
              throw new Error('Product unavailable')
            }
            const itemTotal = Number(product.price) * item.quantity
            totalAmount += itemTotal
            orderItems.push({
              productId: product.id,
              quantity: item.quantity,
              price: product.price,
              sellerId: product.sellerId,
            })
          }

          const platformConfig = await tx.platformConfig.findFirst()
          const platformFeePercent = platformConfig
            ? Number(platformConfig.platformFee)
            : 5
          const platformFee = (totalAmount * platformFeePercent) / 100

          const sellerGroups = new Map<string, typeof orderItems>()
          for (const item of orderItems) {
            if (!sellerGroups.has(item.sellerId)) {
              sellerGroups.set(item.sellerId, [])
            }
            sellerGroups.get(item.sellerId)!.push(item)
          }

          for (const [sellerId, sellerItems] of sellerGroups.entries()) {
            // Check if any item in this seller's order is MANUAL delivery
            const hasManualDelivery = sellerItems.some(item => {
              const product = products.find(p => p.id === item.productId)
              return product?.deliveryType === 'MANUAL'
            })

            const sellerTotal = sellerItems.reduce(
              (sum, item) => sum + Number(item.price) * item.quantity,
              0
            )
            const sellerPlatformFee = (sellerTotal * platformFeePercent) / 100
            const sellerSellerAmount = sellerTotal - sellerPlatformFee

            // Set status based on delivery type
            const orderStatus = hasManualDelivery ? 'pending_delivery' : 'completed'
            const deliveredAt = hasManualDelivery ? null : new Date()

            const order = await tx.order.create({
              data: {
                buyerId: userId,
                sellerId,
                totalAmount: sellerTotal,
                platformFee: sellerPlatformFee,
                sellerAmount: sellerSellerAmount,
                paymentMethod: 'stripe',
                stripePaymentId: session.payment_intent as string,
                status: orderStatus,
                deliveredAt: deliveredAt,
                items: {
                  create: sellerItems.map((item) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                    price: item.price,
                  })),
                },
              },
              include: {
                items: {
                  include: {
                    product: true,
                  },
                },
              },
            })

            // Assign keys (only for AUTO delivery products or if you want to reserve keys for manual too? 
            // Usually Manual means no keys in logic, but if they exist, we might reserve them.
            // For now, let's keep key assignment for AUTO products only to be safe, 
            // or assign them but they won't be shown until delivered?
            // Existing logic assigns if keys exist. Let's stick to assigning if keys exist, 
            // but the status is what matters for visibility.)
            // Actually, if it's manual, we probably shouldn't auto-dispense keys.

            for (const orderItem of order.items) {
              const product = orderItem.product

              // Only auto-assign keys if it's NOT Manual? 
              // Or if Key exists?
              // Let's assume Manual delivery means the seller sends the key manually later.
              // So we should NOT auto-assign keys for Manual products.

              if (product.deliveryType === 'MANUAL') {
                // Update stock (decrement) but don't assign keys
                await tx.product.update({
                  where: { id: product.id },
                  data: {
                    stock: { decrement: orderItem.quantity },
                  },
                })
                continue;
              }

              // Check if product has keys (for AUTO)
              const hasKeys = await tx.productKey.count({
                where: {
                  productId: product.id,
                  status: 'available',
                },
              }) > 0

              if (hasKeys) {
                // Assign keys atomically
                try {
                  await assignKeysToOrderItem(
                    tx,
                    product.id,
                    orderItem.quantity,
                    orderItem.id
                  )

                  // Update stock to match available keys
                  const availableKeysCount = await tx.productKey.count({
                    where: {
                      productId: product.id,
                      status: 'available',
                    },
                  })

                  await tx.product.update({
                    where: { id: product.id },
                    data: { stock: availableKeysCount },
                  })
                } catch (keyError: any) {
                  // If key assignment fails, rollback the entire transaction
                  throw new Error(`Key assignment failed: ${keyError.message}`)
                }
              } else {
                // No keys, just update stock normally
                await tx.product.update({
                  where: { id: product.id },
                  data: {
                    stock: { decrement: orderItem.quantity },
                  },
                })
              }
            }

            // ONLY credit seller wallet if order is COMPLETED (Auto delivery)
            if (orderStatus === 'completed') {
              const sellerWallet = await tx.wallet.findUnique({
                where: { userId: sellerId },
              })

              if (sellerWallet) {
                await tx.wallet.update({
                  where: { userId: sellerId },
                  data: { balance: { increment: sellerSellerAmount } },
                })

                await tx.transaction.create({
                  data: {
                    userId: sellerId,
                    walletId: sellerWallet.id,
                    type: 'sale',
                    amount: sellerSellerAmount,
                    description: `Sale from order`,
                    orderId: order.id,
                  },
                })
              }
            }
          }
        })
      }
    }

    res.json({ received: true })
  } catch (error: any) {
    console.error('Webhook processing error:', error)
    res.status(500).json({ error: error.message })
  }
})

export default router
