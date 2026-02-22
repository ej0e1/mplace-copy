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
        disputes: {
          where: { orderItemId: null }
        },
        items: {
          include: {
            disputes: true,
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
            variant: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    const orderIds = orders.map((order) => order.id)
    const reviews = orderIds.length > 0
      ? await prisma.productReview.findMany({
        where: {
          buyerId: userId,
          orderId: { in: orderIds },
        },
        select: {
          id: true,
          orderId: true,
          productId: true,
          rating: true,
          reviewText: true,
          createdAt: true,
        },
      })
      : []
    const reviewMap = new Map<string, (typeof reviews)[number]>()
    for (const review of reviews) {
      reviewMap.set(`${review.orderId}:${review.productId}`, review)
    }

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

        const existingReview = reviewMap.get(`${order.id}:${item.productId}`) || null

        // Check if this is a manual delivery product
        const isManuallyDelivered = item.product.deliveryType === 'MANUAL'

        // Determine item-level delivery status
        let isDelivered = false
        let itemDeliveredAt: Date | null = null

        if (isManuallyDelivered) {
          // For MANUAL: Check item level delivery first
          isDelivered = !!item.deliveryContent || order.status === 'completed'
          itemDeliveredAt = item.deliveryContent ? order.updatedAt : order.deliveredAt // rough estimate for item deliver time if not tracked
        } else {
          // For AUTO: Delivered if keys are assigned
          isDelivered = keys.length >= item.quantity
          itemDeliveredAt = keys.length > 0 ? (keys[0].soldAt || order.deliveredAt) : null

          if (order.status === 'completed') {
            isDelivered = true
            if (!itemDeliveredAt) itemDeliveredAt = order.deliveredAt
          }
        }

        // Calculate Warranty Ends At (Backend Source of Truth)
        let warrantyEndsAt: Date | null = null
        if (itemDeliveredAt) {
          const warrantyHours = item.warrantyHours ?? item.product.warrantyHours ?? 24
          warrantyEndsAt = new Date(itemDeliveredAt.getTime() + (warrantyHours * 60 * 60 * 1000))
        }

        // Determine if there is a dispute for THIS item (or legacy order-level dispute)
        const relevantDisputes = [...item.disputes, ...order.disputes]
        const hasOpenDispute = relevantDisputes.some(d =>
          ['open', 'seller_responded', 'awaiting_buyer_confirmation', 'escalated'].includes(d.status)
        )
        const resolvedDispute = relevantDisputes.find(d =>
          ['resolved_by_seller', 'resolved_by_admin'].includes(d.status)
        )

        return {
          id: item.id,
          orderId: order.id,
          productId: item.product.id,
          productTitle: item.variant?.variantName ? `${item.product.title} - ${item.variant.variantName}` : item.product.title,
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
          warrantyHours: item.warrantyHours,
          purchaseDate: order.createdAt,
          deliveredAt: itemDeliveredAt,
          isDelivered,
          deliveryContent: item.deliveryContent || (order.items.length === 1 ? order.deliveryContent : null), // Fallback for single item orders or legacy
          deliveryType: item.product.deliveryType,
          isManuallyDelivered,
          orderStatus: order.status,
          eligibleForReview: order.eligibleForReview,
          hasReview: !!existingReview,
          review: existingReview,
          cancelReason: order.cancelReason,
          warrantyEndsAt,
          hasOpenDispute,
          isResolved: !!resolvedDispute,
          resolution: resolvedDispute?.resolution || null,
          resolvedAt: resolvedDispute?.resolvedAt || null,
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
