import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

router.use(authenticate)

const SELLER_RESPONSE_TIMEOUT_HOURS = 48
const SELLER_RESPONSE_TIMEOUT_MS = SELLER_RESPONSE_TIMEOUT_HOURS * 60 * 60 * 1000

const maybeEscalateForTimeout = async (dispute: { id: string; status: string; createdAt: Date; updatedAt?: Date }) => {
  if (dispute.status !== 'open') return dispute
  const createdAtMs = new Date(dispute.createdAt).getTime()
  if (Date.now() - createdAtMs < SELLER_RESPONSE_TIMEOUT_MS) return dispute

  const updated = await prisma.dispute.update({
    where: { id: dispute.id },
    data: { status: 'escalated' },
  })

  return { ...dispute, status: updated.status, updatedAt: updated.updatedAt }
}

// Get single dispute
router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params

    const dispute = await prisma.dispute.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            items: {
              include: {
                product: {
                  select: {
                    id: true,
                    title: true,
                    imageUrl: true,
                    warrantyHours: true
                  }
                }
              }
            }
          }
        },
        orderItem: {
          include: {
            product: true
          }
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
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                isAdmin: true,
                isSeller: true
              }
            }
          }
        }
      },
    })

    if (!dispute) {
      return res.status(404).json({ error: 'Dispute not found' })
    }

    // Authorization
    const user = await prisma.user.findUnique({ where: { id: req.userId! } })
    const isParticipant = dispute.buyerId === req.userId || dispute.sellerId === req.userId
    const isAdmin = user?.isAdmin || false

    if (!isParticipant && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized' })
    }

    const maybeUpdated = await maybeEscalateForTimeout(dispute)
    res.json(maybeUpdated)
  } catch (error) {
    console.error('Get dispute error:', error)
    res.status(500).json({ error: 'Failed to fetch dispute' })
  }
})

// Get user disputes
router.get('/', async (req: AuthRequest, res) => {
  try {
    const view = typeof req.query.view === 'string' ? req.query.view : undefined
    const where =
      view === 'buyer'
        ? { buyerId: req.userId! }
        : view === 'seller'
          ? { sellerId: req.userId! }
          : { OR: [{ buyerId: req.userId! }, { sellerId: req.userId! }] }

    const disputes = await prisma.dispute.findMany({
      where,
      select: {
        id: true,
        orderId: true,
        orderItemId: true,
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
        orderItem: {
          select: {
            id: true,
            product: {
              select: {
                title: true,
                imageUrl: true
              }
            }
          }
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

    const updatedDisputes = await Promise.all(
      disputes.map((dispute) => maybeEscalateForTimeout(dispute))
    )

    res.json(updatedDisputes)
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
    body('orderItemId').notEmpty().isString().isLength({ min: 1, max: 50 }),
    body('reason').trim().notEmpty().isLength({ max: 2000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { orderId, orderItemId, reason } = req.body

      // Verify order and item exist
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          items: {
            where: { id: orderItemId },
            include: { product: true }
          }
        }
      })

      if (!order || order.items.length === 0) {
        return res.status(404).json({ error: 'Order or item not found' })
      }

      const item = order.items[0]

      if (order.buyerId !== req.userId!) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      // Check warranty status at ITEM level
      // We previously calculated this in library.ts, but let's re-calculate or check schema
      const isAUTO = item.product.deliveryType === 'AUTO'

      // Determine delivery time for this item
      let deliveredTime: number | null = null
      if (isAUTO) {
        const keys = await prisma.productKey.findMany({
          where: { orderItemId: item.id, status: 'sold' },
          orderBy: { soldAt: 'asc' },
          take: 1
        })
        deliveredTime = keys.length > 0 ? new Date(keys[0].soldAt!).getTime() : null
      } else {
        deliveredTime = item.deliveryContent ? new Date(order.updatedAt).getTime() : null
      }

      if (!deliveredTime && order.status !== 'completed') {
        return res.status(400).json({ error: 'Item has not been delivered yet' })
      }

      // Fallback to order delivery time if item-specific not found but order completed
      if (!deliveredTime && order.deliveredAt) {
        deliveredTime = new Date(order.deliveredAt).getTime()
      }

      if (!deliveredTime) {
        return res.status(400).json({ error: 'Could not determine delivery time for this item' })
      }

      const warrantyDuration = item.product.warrantyHours || 24
      const warrantyEndsAt = deliveredTime + (warrantyDuration * 60 * 60 * 1000)

      if (Date.now() > warrantyEndsAt) {
        return res.status(400).json({ error: 'Warranty period for this item has expired' })
      }

      // Check if dispute already exists for THIS item and is OPEN
      const existing = await prisma.dispute.findFirst({
        where: {
          orderItemId,
          status: {
            in: ['open', 'seller_responded', 'escalated']
          }
        },
      })

      if (existing) {
        return res.status(400).json({ error: 'An active dispute already exists for this item' })
      }

      const dispute = await prisma.dispute.create({
        data: {
          orderId,
          orderItemId,
          buyerId: order.buyerId,
          sellerId: order.sellerId,
          reason,
          status: 'open',
          messages: {
            create: {
              userId: req.userId!,
              content: reason,
              isInternal: false
            }
          }
        },
        include: {
          order: true,
          orderItem: { include: { product: true } },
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

// Add message to dispute
router.post(
  '/:id/message',
  [
    body('content').trim().notEmpty().isLength({ max: 2000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params
      const { content } = req.body
      const userId = req.userId!

      const dispute = await prisma.dispute.findUnique({
        where: { id },
        include: { buyer: true, seller: true }
      })

      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' })
      }

      if (!['open', 'seller_responded'].includes(dispute.status)) {
        return res.status(400).json({ error: 'Dispute is not open for replies' })
      }

      // Verify authorization (Buyer, Seller, or Admin)
      const user = await prisma.user.findUnique({ where: { id: userId } })
      const isParticipant = dispute.buyerId === userId || dispute.sellerId === userId
      const isAdmin = user?.isAdmin || false

      if (!isParticipant && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      const message = await prisma.disputeMessage.create({
        data: {
          disputeId: id,
          userId,
          content,
          isInternal: false // Admins can implement internal notes later if needed
        },
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              isAdmin: true,
              isSeller: true
            }
          }
        }
      })

      // Update dispute status if seller replies
      if (dispute.sellerId === userId && dispute.status === 'open') {
        await prisma.dispute.update({
          where: { id },
          data: { status: 'seller_responded' }
        })
      }

      res.status(201).json(message)
    } catch (error) {
      console.error('Add message error:', error)
      res.status(500).json({ error: 'Failed to add message' })
    }
  }
)

// Escalate dispute (Buyer only)
router.post('/:id/escalate', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params
    const userId = req.userId!

    const dispute = await prisma.dispute.findUnique({ where: { id } })

    if (!dispute) {
      return res.status(404).json({ error: 'Dispute not found' })
    }

    if (dispute.buyerId !== userId) {
      return res.status(403).json({ error: 'Not authorized' })
    }

    if (!['open', 'seller_responded'].includes(dispute.status)) {
      return res.status(400).json({ error: 'Dispute cannot be escalated' })
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedDispute = await tx.dispute.update({
        where: { id },
        data: { status: 'escalated' },
      })

      await tx.disputeMessage.create({
        data: {
          disputeId: id,
          userId,
          content: 'Buyer escalated to admin',
          isInternal: false,
        },
      })

      return updatedDispute
    })

    res.json(updated)
  } catch (error) {
    console.error('Escalate dispute error:', error)
    res.status(500).json({ error: 'Failed to escalate dispute' })
  }
})

// Resolve dispute (Seller only)
router.post(
  '/:id/resolve-by-seller',
  [
    body('resolution').trim().notEmpty().isLength({ max: 2000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params
      const { resolution } = req.body
      const userId = req.userId!

      const dispute = await prisma.dispute.findUnique({ where: { id } })

      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' })
      }

      if (dispute.sellerId !== userId) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      if (!['open', 'seller_responded'].includes(dispute.status)) {
        return res.status(400).json({ error: 'Dispute cannot be resolved by seller' })
      }

      const updated = await prisma.$transaction(async (tx) => {
        const updatedDispute = await tx.dispute.update({
          where: { id },
          data: {
            status: 'resolved_by_seller',
            resolution,
            resolvedBy: userId,
            resolvedAt: new Date(),
          },
        })

        await tx.disputeMessage.create({
          data: {
            disputeId: id,
            userId,
            content: `Dispute resolved by seller: ${resolution}`,
            isInternal: false,
          },
        })

        return updatedDispute
      })

      res.json(updated)
    } catch (error) {
      console.error('Resolve dispute by seller error:', error)
      res.status(500).json({ error: 'Failed to resolve dispute' })
    }
  }
)

// Resolve dispute (Admin only)
router.post(
  '/:id/resolve',
  [
    body('resolution').trim().notEmpty().isLength({ max: 2000 }).escape(),
    body('action').isIn(['refund', 'reject', 'close']),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      // Check admin
      const user = await prisma.user.findUnique({ where: { id: req.userId! } })
      if (!user?.isAdmin) {
        return res.status(403).json({ error: 'Admin access required' })
      }

      const { id } = req.params
      const { resolution, action } = req.body

      const dispute = await prisma.dispute.findUnique({
        where: { id },
        include: { order: true }
      })

      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' })
      }

      if (dispute.status === 'resolved_by_admin' || dispute.status === 'resolved_by_seller') {
        return res.status(400).json({ error: 'Dispute is already resolved' })
      }

      // Perform action
      await prisma.$transaction(async (tx) => {
        // Update dispute
        await tx.dispute.update({
          where: { id },
          data: {
            status: 'resolved_by_admin',
            resolution,
            resolvedBy: req.userId,
            resolvedAt: new Date(),
          }
        })

        // Add resolution message
        await tx.disputeMessage.create({
          data: {
            disputeId: id,
            userId: req.userId!,
            content: `Dispute resolved: ${resolution} (Action: ${action})`,
            isInternal: false
          }
        })

        // Handle refunds if action is refund
        if (action === 'refund' && dispute.order.status !== 'refunded') {
          // Logic to process refund would go here
          // For now, we update order status
          await tx.order.update({
            where: { id: dispute.orderId },
            data: { status: 'refunded' }
          })

          // If we have wallet logic, we would reverse the transaction here
        }
      })

      res.json({ success: true })
    } catch (error) {
      console.error('Resolve dispute error:', error)
      res.status(500).json({ error: 'Failed to resolve dispute' })
    }
  }
)

export default router
