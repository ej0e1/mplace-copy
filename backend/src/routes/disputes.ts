import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

router.use(authenticate)

// Get user disputes
router.get('/', async (req: AuthRequest, res) => {
  try {
    const disputes = await prisma.dispute.findMany({
      where: {
        OR: [{ buyerId: req.userId! }, { sellerId: req.userId! }],
      },
      select: {
        id: true,
        orderId: true,
        reason: true,
        status: true,
        resolution: true,
        resolvedAt: true,
        createdAt: true,
        updatedAt: true,
        order: {
          select: {
            id: true,
            totalAmount: true,
            items: {
              select: {
                id: true,
                quantity: true,
                price: true,
                product: {
                  select: {
                    id: true,
                    title: true,
                    imageUrl: true,
                  },
                },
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
      orderBy: { createdAt: 'desc' },
    })

    res.json(disputes)
  } catch (error) {
    console.error('Get disputes error:', error)
    res.status(500).json({ error: 'Failed to fetch disputes' })
  }
})

// Create dispute
router.post(
  '/',
  sanitizeInput,
  [
    body('orderId').notEmpty().isString().isLength({ min: 1, max: 50 }),
    body('reason').trim().notEmpty().isLength({ max: 2000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { orderId, reason } = req.body

      // Verify order exists and user is buyer
      const order = await prisma.order.findUnique({
        where: { id: orderId },
      })

      if (!order) {
        return res.status(404).json({ error: 'Order not found' })
      }

      if (order.buyerId !== req.userId!) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      // Check if dispute already exists
      const existing = await prisma.dispute.findFirst({
        where: { orderId },
      })

      if (existing) {
        return res.status(400).json({ error: 'Dispute already exists for this order' })
      }

      const dispute = await prisma.dispute.create({
        data: {
          orderId,
          buyerId: order.buyerId,
          sellerId: order.sellerId,
          reason,
          status: 'open',
        },
        include: {
          order: true,
          buyer: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          seller: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      res.status(201).json(dispute)
    } catch (error) {
      console.error('Create dispute error:', error)
      res.status(500).json({ error: 'Failed to create dispute' })
    }
  }
)

export default router
