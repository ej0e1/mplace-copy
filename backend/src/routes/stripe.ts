import express from 'express'
import Stripe from 'stripe'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { assignKeysToOrderItem, validateKeyAvailability } from '../utils/keyAssignment'
import { orderService } from '../services/orderService'
import { convertForStripe, toSmallestUnit, fromSmallestUnit } from '../utils/exchangeRates'
import { getGatewayCredentials } from '../utils/gatewayCredentials'
import { getRequirementFlagsByTiming, validateBuyerContactFormat, validateBuyerContactRequirements } from '../utils/buyerContact'

const router = express.Router()

async function getStripeClient(): Promise<Stripe> {
  const creds = await getGatewayCredentials('stripe')
  const secretKey = creds.secretKey || process.env.STRIPE_SECRET_KEY || ''
  return new Stripe(secretKey, { apiVersion: '2023-10-16' })
}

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
      const platformCurrency = (config?.defaultCurrency || 'MYR').toLowerCase()

      // Amount from frontend is in platform (display) currency
      const amountInSmallestUnit = toSmallestUnit(parseFloat(amount), platformCurrency)

      const stripeClient = await getStripeClient()
      const session = await stripeClient.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: platformCurrency,
              product_data: {
                name: 'Add Funds to Wallet',
              },
              unit_amount: amountInSmallestUnit,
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
    body('orderData.buyerContactEmail').optional().isString().isLength({ max: 255 }),
    body('orderData.buyerWhatsapp').optional().isString().isLength({ max: 20 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { orderData } = req.body
      const { items, buyerContactEmail, buyerWhatsapp } = orderData
      validateBuyerContactFormat({ buyerContactEmail, buyerWhatsapp })

      // Fetch products to calculate real total in base currency and lock in prices.
      const productIds = items.map((i: any) => i.productId)
      const products = await prisma.product.findMany({
        where: { id: { in: productIds } },
        include: { variants: true }
      })
      const requirementFlags = getRequirementFlagsByTiming(products)
      validateBuyerContactRequirements({
        requireEmail: requirementFlags.before.requireEmail,
        requireWhatsapp: requirementFlags.before.requireWhatsapp,
        buyerContactEmail,
        buyerWhatsapp,
      })

      let totalAmountBase = 0
      const itemsWithPrices = items.map((item: any) => {
        const product = products.find(p => p.id === item.productId)
        if (!product) return item
        const variant = item.variantId ? product.variants.find((v: any) => v.id === item.variantId) : null
        const activePrice = variant ? Number(variant.price) : Number(product.price)
        totalAmountBase += activePrice * item.quantity
        return {
          ...item,
          price: activePrice // Storing base price
        }
      })

      const config = await prisma.platformConfig.findFirst()
      const platformCurrency = (config?.defaultCurrency || 'MYR').toUpperCase()

      // Convert base total to platform currency for Stripe.
      const amountInCents = await convertForStripe(totalAmountBase, platformCurrency)

      const stripeClient = await getStripeClient()
      const session = await stripeClient.checkout.sessions.create({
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
          orderData: JSON.stringify({ ...orderData, items: itemsWithPrices, buyerContactEmail, buyerWhatsapp }),
        },
      })

      res.json({ sessionId: session.id, url: session.url })
    } catch (error: any) {
      console.error('Create order checkout error:', error)
      res.status(500).json({ error: error.message || 'Failed to create checkout' })
    }
  }
)

// Webhook is now handled in callback.ts to avoid global middleware issues

export default router
