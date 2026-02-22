import express from 'express'
import Stripe from 'stripe'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { getGatewayCredentials } from '../utils/gatewayCredentials'
import { toSmallestUnit } from '../utils/exchangeRates'

const router = express.Router()

router.use(authenticate)

async function getStripeClient(): Promise<Stripe> {
  const creds = await getGatewayCredentials('stripe')
  const secretKey = creds.secretKey || process.env.STRIPE_SECRET_KEY || ''
  return new Stripe(secretKey, { apiVersion: '2023-10-16' })
}

// Get wallet balance
router.get('/balance', async (req: AuthRequest, res) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.userId! },
      include: {
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    })

    if (!wallet) {
      return res.status(404).json({ error: 'Wallet not found' })
    }

    res.json(wallet)
  } catch (error) {
    console.error('Get wallet error:', error)
    res.status(500).json({ error: 'Failed to fetch wallet' })
  }
})

// Get transactions
router.get('/transactions', async (req: AuthRequest, res) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.userId! },
    })

    if (!wallet) {
      return res.status(404).json({ error: 'Wallet not found' })
    }

    const transactions = await prisma.transaction.findMany({
      where: { walletId: wallet.id },
      include: {
        order: {
          select: {
            id: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    res.json(transactions)
  } catch (error) {
    console.error('Get transactions error:', error)
    res.status(500).json({ error: 'Failed to fetch transactions' })
  }
})

// Initiate Stripe wallet top-up checkout
router.post(
  '/stripe/initiate',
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
      console.error('Wallet Stripe initiate error:', error)
      res.status(500).json({ error: error.message || 'Failed to initiate payment' })
    }
  }
)

export default router
