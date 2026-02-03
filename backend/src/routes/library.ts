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
                }, // Add warrantyHours to product include implicit or explicit? 
                // Wait, product include here is implicit all fields because no select is specified for product.
                // It says include: { category: ..., seller: ... }
                // So warrantyHours should be already included in item.product!
                // But let me check the map function.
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
          deliveredAt: order.deliveredAt,
          deliveryContent: order.deliveryContent,
          deliveryType: item.product.deliveryType,
          isManuallyDelivered,
          orderStatus: order.status,
          cancelReason: order.cancelReason,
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
