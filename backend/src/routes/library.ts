import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'

const router = express.Router()

router.use(authenticate)

// Get user's library (purchased items)
router.get('/', async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!

    const orders = await prisma.order.findMany({
      where: {
        buyerId: userId,
        status: { in: ['completed', 'pending_delivery', 'cancelled_refunded'] },
      },
      include: {
        disputes: true, // Fetch disputes to check status
        items: {
          include: {
            product: {
              include: {
                category: {
                  select: {
                    name: true,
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
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    const libraryItemsPromises = orders.flatMap((order) =>
      order.items.map(async (item) => {
        // Get delivered keys for this order item
        const keys = await prisma.productKey.findMany({
          where: {
            orderItemId: item.id,
            status: 'sold',
          },
          select: {
            keyValue: true,
            soldAt: true,
          },
        })

        // Check if this is a manual delivery product
        const isManuallyDelivered = item.product.deliveryType === 'MANUAL'

        // Determine item-level delivery status
        let isDelivered = false
        let itemDeliveredAt: Date | null = null

        if (isManuallyDelivered) {
          // For MANUAL: Default to order status logic
          isDelivered = order.status === 'completed'
          itemDeliveredAt = order.deliveredAt
        } else {
          // For AUTO: Delivered if keys are assigned
          // Note: In some mixed orders, AUTO keys are delivered immediately even if order is 'pending_delivery'
          isDelivered = keys.length >= item.quantity
          itemDeliveredAt = keys.length > 0 ? (keys[0].soldAt || order.deliveredAt) : null

          // Fallback: If order is completed, mark as delivered anyway (failsafe)
          if (order.status === 'completed') {
            isDelivered = true
            if (!itemDeliveredAt) itemDeliveredAt = order.deliveredAt
          }
        }

        // Calculate Warranty Ends At (Backend Source of Truth)
        let warrantyEndsAt: Date | null = null
        if (itemDeliveredAt) {
          const warrantyHours = item.product.warrantyHours || 24
          warrantyEndsAt = new Date(itemDeliveredAt.getTime() + (warrantyHours * 60 * 60 * 1000))
        }

        // Determine if there is an OPEN dispute
        const hasOpenDispute = order.disputes.some(d =>
          ['open', 'seller_responded', 'in_review'].includes(d.status)
        )

        return {
          id: item.id,
          orderId: order.id,
          productId: item.product.id,
          productTitle: item.product.title,
          productDescription: item.product.description,
          productImageUrl: item.product.imageUrl,
          category: item.product.category.name,
          seller: {
            id: item.product.seller.id,
            name: `${item.product.seller.firstName} ${item.product.seller.lastName}`,
            email: item.product.seller.email,
          },
          price: Number(item.price),
          quantity: item.quantity,
          purchaseDate: order.createdAt,
          deliveredAt: itemDeliveredAt,
          isDelivered,
          deliveryContent: order.deliveryContent,
          deliveryType: item.product.deliveryType,
          isManuallyDelivered,
          orderStatus: order.status,
          cancelReason: order.cancelReason,
          warrantyEndsAt, // Return calculated warranty expiration
          hasOpenDispute, // Return explicit boolean
          keys: keys.map((k) => ({
            value: k.keyValue,
            deliveredAt: k.soldAt,
          })),
        }
      })
    )

    const libraryItems = await Promise.all(libraryItemsPromises)

    res.json(libraryItems)
  } catch (error) {
    console.error('Get library error:', error)
    res.status(500).json({ error: 'Failed to fetch library' })
  }
})

export default router
