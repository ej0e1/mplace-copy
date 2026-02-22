import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'

const router = express.Router()

router.use(authenticate)

// Get buyer dashboard metrics
router.get('/buyer', async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!

    // Get wallet balance
    const wallet = await prisma.wallet.findUnique({
      where: { userId },
    })

    const balance = wallet ? Number(wallet.balance) : 0

    // Get completed orders
    const completedOrders = await prisma.order.findMany({
      where: {
        buyerId: userId,
        status: 'completed',
      },
    })

    const totalPurchases = completedOrders.length
    const totalSpent = completedOrders.reduce(
      (sum, order) => sum + Number(order.totalAmount?.toString() || '0'),
      0
    )

    // Monthly spending (current month)
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthlyOrders = completedOrders.filter(
      (order) => new Date(order.createdAt) >= startOfMonth
    )
    const monthlySpent = monthlyOrders.reduce(
      (sum, order) => sum + Number(order.totalAmount?.toString() || '0'),
      0
    )

    // Recent activity (last 10 orders)
    const recentOrders = await prisma.order.findMany({
      where: { buyerId: userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                title: true,
              },
            },
            variant: true,
          },
        },
        seller: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })

    res.json({
      balance,
      totalPurchases,
      totalSpent,
      monthlySpent,
      recentActivity: recentOrders.map((order) => ({
        id: order.id,
        amount: Number(order.totalAmount?.toString() || '0'),
        status: order.status,
        createdAt: order.createdAt,
        items: order.items.map((item) => ({
          productTitle: item.variant?.variantName ? `${item.product?.title} - ${item.variant.variantName}` : (item.product?.title || 'Unknown Product'),
          quantity: item.quantity,
        })),
        seller: order.seller ? `${order.seller.firstName} ${order.seller.lastName}` : 'Unknown Seller',
      })),
    })
  } catch (error: any) {
    console.error('Get buyer dashboard error:', error)
    // Enhanced error logging to help debug on server side
    if (error.code) console.error('Error Code:', error.code)
    if (error.meta) console.error('Error Meta:', error.meta)
    res.status(500).json({ error: 'Failed to fetch dashboard data', details: error.message })
  }
})

export default router
