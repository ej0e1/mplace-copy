import express from 'express'
import Stripe from 'stripe'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { assignKeysToOrderItem, validateKeyAvailability } from '../utils/keyAssignment'
import { orderService } from '../services/orderService'
import { convertForStripe, normalizeToUSD } from '../utils/exchangeRates'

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

      const config = await prisma.platformConfig.findFirst()
      const platformCurrency = config?.defaultCurrency?.toLowerCase() || 'usd'

      // The 'amount' from frontend is already in platform currency if the frontend is doing its job.
      // However, for consistency, let's assume 'amount' is what the user WANTS to add in platform currency.
      const amountInCents = Math.round(parseFloat(amount) * 100)

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: platformCurrency,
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
    body('orderData').notEmpty().isObject(),
    body('orderData.items').isArray().notEmpty(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { orderData } = req.body
      const { items } = orderData

      // Fetch products to calculate real total in USD and lock in prices
      const productIds = items.map((i: any) => i.productId)
      const products = await prisma.product.findMany({
        where: { id: { in: productIds } }
      })

      let totalUSD = 0
      const itemsWithPrices = items.map((item: any) => {
        const product = products.find(p => p.id === item.productId)
        if (!product) return item
        totalUSD += Number(product.price) * item.quantity
        return {
          ...item,
          price: Number(product.price) // Storing base USD price
        }
      })

      const config = await prisma.platformConfig.findFirst()
      const platformCurrency = config?.defaultCurrency?.toUpperCase() || 'USD'

      // Convert USD total to platform currency for Stripe
      const amountInCents = await convertForStripe(totalUSD, platformCurrency)

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: platformCurrency.toLowerCase(),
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
          orderData: JSON.stringify({ ...orderData, items: itemsWithPrices }),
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
        const sessionCurrency = session.currency?.toUpperCase() || 'USD'
        const amountInSessionCurrency = (session.amount_total || 0) / 100

        // Normalize amount to USD for storage
        const amountInUSD = await normalizeToUSD(amountInSessionCurrency, sessionCurrency)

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
              balance: { increment: amountInUSD },
            },
          })

          await tx.transaction.create({
            data: {
              userId,
              walletId: wallet.id,
              type: 'deposit',
              amount: amountInUSD,
              description: `Wallet deposit via Stripe (${amountInSessionCurrency} ${sessionCurrency})`,
              stripePaymentId: session.payment_intent as string,
            },
          })
        })
      } else if (session.metadata?.type === 'order_payment' && session.metadata?.userId) {
        const userId = session.metadata.userId
        const orderData = JSON.parse(session.metadata.orderData || '{}')

        // Create order using shared service
        // This ensures consistant delivery logic with wallet purchases
        const { items } = orderData

        // Re-construct clean items array for service
        const cleanItems = items.map((item: any) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price
        }))

        await orderService.completeOrder({
          buyerId: userId,
          items: cleanItems,
          paymentMethod: 'stripe',
          stripePaymentId: session.payment_intent as string,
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
