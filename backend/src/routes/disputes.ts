import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

router.use(authenticate)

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

    res.json(dispute)
  } catch (error) {
    console.error('Get dispute error:', error)
    res.status(500).json({ error: 'Failed to fetch dispute' })
  }
})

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
        include: {
          items: {
            include: {
              product: true
            }
          }
        }
      })

      if (!order) {
        return res.status(404).json({ error: 'Order not found' })
      }

      if (order.buyerId !== req.userId!) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      // Check warranty status
      if (!order.deliveredAt) {
        return res.status(400).json({ error: 'Order has not been delivered yet' })
      }

      // We assume one product per order for warranty calculation basics, or take the max warranty?
      // For now, let's assume the first item defines the warranty or check all items?
      // In this marketplace, it seems orders have items. Let's check if ANY item is within warranty? 
      // Or strictly, the dispute is usually about the whole order or specific item?
      // The requirement says "Product / Listing: Add warrantyDuration". 
      // Let's check if the warranty period has passed for the order based on the item with the longest warranty or just strictly first item?
      // Given the requirement "current_time <= warrantyEndsAt", let's calculate based on the items.

      const warrantyDuration = order.items.length > 0 ? order.items[0].product.warrantyHours : 24
      const deliveredTime = new Date(order.deliveredAt).getTime()
      const warrantyEndsAt = deliveredTime + (warrantyDuration * 60 * 60 * 1000)

      if (Date.now() > warrantyEndsAt) {
        return res.status(400).json({ error: 'Warranty period has expired' })
      }

      // Check if dispute already exists and is OPEN
      const existing = await prisma.dispute.findFirst({
        where: {
          orderId,
          status: {
            in: ['open', 'seller_responded', 'in_review']
          }
        },
      })

      if (existing) {
        return res.status(400).json({ error: 'An active dispute already exists for this order' })
      }

      const dispute = await prisma.dispute.create({
        data: {
          orderId,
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

      if (dispute.status === 'resolved' || dispute.status === 'closed') {
        return res.status(400).json({ error: 'Dispute is already resolved' })
      }

      // Perform action
      await prisma.$transaction(async (tx) => {
        // Update dispute
        await tx.dispute.update({
          where: { id },
          data: {
            status: 'resolved',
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
