import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireSeller, AuthRequest } from '../middleware/auth'
import { sanitizeInput } from '../middleware/security'
import { body, validationResult } from 'express-validator'

const router = express.Router()

// PUBLIC ROUTE: Get seller public profile (no authentication required)
router.get('/profile/:id', async (req, res) => {
  try {
    const sellerId = req.params.id
    if (!sellerId || typeof sellerId !== 'string' || sellerId.length > 100) {
      return res.status(400).json({ error: 'Invalid seller ID' })
    }

    const seller = await prisma.user.findFirst({
      where: {
        id: sellerId,
        isSeller: true,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        createdAt: true,
        preferredCurrency: true,
        isAdmin: true,
      },
    })

    if (!seller) {
      return res.status(404).json({ error: 'Seller not found' })
    }

    // Get seller's products (exclude deleted)
    const products = await prisma.product.findMany({
      where: {
        sellerId,
        isActive: true,
        isDeleted: false,
      },
      include: {
        category: true,
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            preferredCurrency: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Get total sales count
    const totalSales = await prisma.order.count({
      where: {
        sellerId,
        status: 'completed',
      },
    })

    // Calculate average rating from completed orders (placeholder - no reviews table yet)
    const averageRating = 5.0
    const reviewCount = 0

    res.json({
      seller: {
        ...seller,
        totalSales,
        averageRating,
        reviewCount,
        memberSince: seller.createdAt,
      },
      products,
    })
  } catch (error) {
    console.error('Get seller profile error:', error)
    res.status(500).json({ error: 'Failed to fetch seller profile' })
  }
})

// Protected routes below
router.use(authenticate)
router.use(requireSeller)

// Get notification counts
router.get('/notifications/counts', async (req: AuthRequest, res) => {
  try {
    const sellerId = req.userId!

    const [manualOrders, disputes] = await Promise.all([
      prisma.order.count({
        where: {
          sellerId,
          status: 'pending_delivery',
          items: {
            some: {
              product: {
                deliveryType: 'MANUAL'
              }
            }
          }
        }
      }),
      prisma.dispute.count({
        where: {
          sellerId,
          status: 'open'
        }
      })
    ])

    res.json({
      manualOrders,
      disputes
    })
  } catch (error) {
    console.error('Get seller notification counts error:', error)
    res.status(500).json({ error: 'Failed to fetch notification counts' })
  }
})

// Get seller dashboard metrics
router.get('/dashboard', async (req: AuthRequest, res) => {
  try {
    const sellerId = req.userId!

    // Total revenue (sum of sellerAmount from completed orders)
    const completedOrders = await prisma.order.findMany({
      where: {
        sellerId,
        status: 'completed',
      },
    })

    const totalRevenue = completedOrders.reduce(
      (sum, order) => sum + Number(order.sellerAmount),
      0
    )

    // Money on hold (pending orders)
    const pendingOrders = await prisma.order.findMany({
      where: {
        sellerId,
        status: { in: ['pending', 'processing', 'pending_delivery'] },
      },
    })

    const moneyOnHold = pendingOrders.reduce(
      (sum, order) => sum + Number(order.sellerAmount),
      0
    )

    // Active listings (exclude deleted)
    const activeListings = await prisma.product.count({
      where: {
        sellerId,
        isActive: true,
        isDeleted: false,
      },
    })

    // Total sales count
    const totalSales = completedOrders.length

    // Get wallet balance
    const wallet = await prisma.wallet.findUnique({
      where: { userId: sellerId },
    })

    const availableBalance = wallet ? Number(wallet.balance) : 0

    res.json({
      totalRevenue,
      moneyOnHold,
      activeListings,
      totalSales,
      availableBalance,
    })
  } catch (error) {
    console.error('Get seller dashboard error:', error)
    res.status(500).json({ error: 'Failed to fetch seller dashboard' })
  }
})

// Get seller's products (listings)
router.get('/listings', async (req: AuthRequest, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { sellerId: req.userId! },
      include: {
        category: true,
        _count: {
          select: {
            orderItems: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    // Debug: Log product statuses
    console.log(`[Seller Listings] Found ${products.length} products. Deleted counts:`,
      products.filter(p => p.isDeleted).length)

    res.json(products)
  } catch (error) {
    console.error('Get listings error:', error)
    res.status(500).json({ error: 'Failed to fetch listings' })
  }
})

// Get seller's sales (orders)
router.get('/orders', async (req: AuthRequest, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { sellerId: req.userId! },
      include: {
        items: {
          include: {
            product: true,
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
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(orders)
  } catch (error) {
    console.error('Get seller orders error:', error)
    res.status(500).json({ error: 'Failed to fetch orders' })
  }
})

// Get seller's pending manual delivery orders
router.get('/manual-orders', async (req: AuthRequest, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: {
        sellerId: req.userId!,
        status: 'pending_delivery',
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                imageUrl: true,
                deliveryType: true,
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
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(orders)
  } catch (error) {
    console.error('Get manual orders error:', error)
    res.status(500).json({ error: 'Failed to fetch manual orders' })
  }
})

// Deliver a manual order to buyer
router.post('/orders/:id/deliver', async (req: AuthRequest, res) => {
  try {
    const orderId = req.params.id
    const sellerId = req.userId!

    // Find the order
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        buyer: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    })

    if (!order) {
      return res.status(404).json({ error: 'Order not found' })
    }

    // Check authorization - must be seller or admin
    if (order.sellerId !== sellerId && !req.isAdmin) {
      return res.status(403).json({ error: 'Not authorized to deliver this order' })
    }

    // Check order status
    if (order.status !== 'pending_delivery') {
      return res.status(400).json({ error: `Order cannot be delivered. Current status: ${order.status}` })
    }

    const { content } = req.body
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Delivery content is required' })
    }

    // Update order status and credit seller wallet in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Update order status
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'completed',
          deliveredAt: new Date(),
          deliveryContent: content.trim(),
        },
        include: {
          buyer: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          items: {
            include: {
              product: true,
            },
          },
        },
      })

      // Credit seller wallet
      const sellerWallet = await tx.wallet.findUnique({
        where: { userId: sellerId },
      })

      if (sellerWallet) {
        await tx.wallet.update({
          where: { userId: sellerId },
          data: {
            balance: { increment: Number(order.sellerAmount) },
          },
        })

        await tx.transaction.create({
          data: {
            userId: sellerId,
            walletId: sellerWallet.id,
            type: 'sale',
            amount: Number(order.sellerAmount),
            description: `Manual delivery sale from order #${orderId.slice(0, 8)}`,
            orderId: orderId,
          },
        })
      }

      return updatedOrder
    })

    res.json({
      message: 'Order delivered successfully',
      order: result,
    })
  } catch (error) {
    console.error('Deliver order error:', error)
    res.status(500).json({ error: 'Failed to deliver order' })
  }
})

// Get seller withdrawals
router.get('/withdrawals', async (req: AuthRequest, res) => {
  try {
    const withdrawals = await prisma.withdrawal.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
    })

    res.json(withdrawals)
  } catch (error) {
    console.error('Get seller withdrawals error:', error)
    res.status(500).json({ error: 'Failed to fetch withdrawals' })
  }
})

// Get seller settings
router.get('/settings', async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: {
        businessName: true,
        businessDescription: true,
        contactEmail: true,
        preferredCurrency: true,
      },
    })

    res.json({
      businessName: user?.businessName || '',
      businessDescription: user?.businessDescription || '',
      contactEmail: user?.contactEmail || '',
      preferredCurrency: user?.preferredCurrency || 'USD',
    })
  } catch (error) {
    console.error('Get seller settings error:', error)
    res.status(500).json({ error: 'Failed to fetch seller settings' })
  }
})

// Update seller settings
router.put('/settings', sanitizeInput, [
  body('businessName').optional().trim().isLength({ max: 200 }),
  body('businessDescription').optional().trim().isLength({ max: 2000 }),
  body('contactEmail').optional({ checkFalsy: true }).isEmail().normalizeEmail().isLength({ max: 255 }),
  body('preferredCurrency').optional().isString().isLength({ min: 3, max: 3 }).isUppercase(),
], async (req: AuthRequest, res) => {
  try {
    console.log('Seller settings update request:', JSON.stringify(req.body))

    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      console.log('Validation errors:', JSON.stringify(errors.array()))
      return res.status(400).json({ errors: errors.array() })
    }

    const { businessName, businessDescription, contactEmail, preferredCurrency } = req.body

    const validCurrencies = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'CNY', 'INR', 'BRL', 'MXN', 'KRW', 'SGD', 'HKD', 'NZD', 'ZAR', 'SEK', 'NOK', 'DKK', 'PLN', 'RUB', 'TRY', 'THB', 'IDR', 'MYR', 'PHP', 'VND']

    if (preferredCurrency && !validCurrencies.includes(preferredCurrency)) {
      return res.status(400).json({ error: 'Invalid currency code' })
    }

    // Handle empty strings as null for optional fields
    const updateData: any = {}
    if (businessName !== undefined) {
      updateData.businessName = businessName === '' ? null : businessName
    }
    if (businessDescription !== undefined) {
      updateData.businessDescription = businessDescription === '' ? null : businessDescription
    }
    if (contactEmail !== undefined) {
      updateData.contactEmail = contactEmail === '' ? null : contactEmail
    }
    if (preferredCurrency !== undefined) {
      updateData.preferredCurrency = preferredCurrency || 'USD'
    }

    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: updateData,
      select: {
        businessName: true,
        businessDescription: true,
        contactEmail: true,
        preferredCurrency: true,
      },
    })

    res.json(updated)
  } catch (error: any) {
    console.error('Update seller settings error:', error)
    // Provide more detailed error message
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' })
    }
    if (error.meta?.target) {
      return res.status(400).json({ error: `Database error: ${error.message}` })
    }
    res.status(500).json({ error: error.message || 'Failed to update seller settings' })
  }
})

export default router
