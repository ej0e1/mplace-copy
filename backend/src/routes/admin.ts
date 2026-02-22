import express from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../utils/prisma'
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput, strictRateLimiter } from '../middleware/security'
import Stripe from 'stripe'
import axios from 'axios'
import { getGatewayCredentials, getGatewayEnvironment } from '../utils/gatewayCredentials'
import { Prisma } from '@prisma/client'


const router = express.Router()

router.use(authenticate)
router.use(requireAdmin)

// Get notification counts
router.get('/notifications/counts', async (req: AuthRequest, res) => {
  try {
    const [
      newUsers,
      pendingSellerApps,
      newOrders,
      pendingWithdrawals,
      openDisputes
    ] = await Promise.all([
      prisma.user.count({ where: { isReviewed: false } }),
      prisma.sellerApplication.count({ where: { status: 'pending' } }),
      prisma.order.count({ where: { isRead: false } }),
      prisma.withdrawal.count({ where: { status: 'pending' } }),
      prisma.dispute.count({ where: { status: 'escalated' } })
    ])

    res.json({
      users: newUsers,
      sellerApps: pendingSellerApps,
      orders: newOrders,
      withdrawals: pendingWithdrawals,
      disputes: openDisputes
    })
  } catch (error) {
    console.error('Get notification counts error:', error)
    res.status(500).json({ error: 'Failed to fetch notification counts' })
  }
})

// Mark notifications as viewed
router.post('/notifications/mark-viewed', async (req: AuthRequest, res) => {
  try {
    const { type } = req.body

    if (type === 'users') {
      await prisma.user.updateMany({
        where: { isReviewed: false },
        data: { isReviewed: true }
      })
    } else if (type === 'orders') {
      await prisma.order.updateMany({
        where: { isRead: false },
        data: { isRead: true }
      })
    }

    res.json({ success: true })
  } catch (error) {
    console.error('Mark viewed error:', error)
    res.status(500).json({ error: 'Failed to mark notifications as viewed' })
  }
})

// Get all users
router.get('/users', async (req: AuthRequest, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        phoneNumber: true,
        firstName: true,
        lastName: true,
        isSeller: true,
        isAdmin: true,
        isBanned: true,
        banReason: true,
        createdAt: true,
        wallet: {
          select: {
            balance: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(users)
  } catch (error) {
    console.error('Get users error:', error)
    res.status(500).json({ error: 'Failed to fetch users' })
  }
})

// Get all transactions
router.get('/transactions', async (req: AuthRequest, res) => {
  try {
    const transactions = await prisma.transaction.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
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

// Get all orders
router.get('/orders', async (req: AuthRequest, res) => {
  try {
    const page = Math.max(parseInt(String(req.query.page || '1'), 10) || 1, 1)
    const limitRaw = parseInt(String(req.query.limit || '10'), 10) || 10
    const limit = Math.min(Math.max(limitRaw, 1), 100)
    const viewAll = req.query.viewAll === 'true'
    const searchQuery = String(req.query.q || '').trim()
    const statusFilter = String(req.query.status || 'all').trim()
    const gatewayFilter = String(req.query.gateway || 'all').trim()

    const where: Prisma.OrderWhereInput = {}

    if (statusFilter !== 'all') {
      where.status = statusFilter as any
    }

    if (gatewayFilter !== 'all') {
      where.paymentMethod = gatewayFilter
    }

    if (searchQuery) {
      where.OR = [
        { id: { contains: searchQuery, mode: 'insensitive' } },
        { buyer: { firstName: { contains: searchQuery, mode: 'insensitive' } } },
        { buyer: { lastName: { contains: searchQuery, mode: 'insensitive' } } },
        { buyer: { email: { contains: searchQuery, mode: 'insensitive' } } },
        { seller: { firstName: { contains: searchQuery, mode: 'insensitive' } } },
        { seller: { lastName: { contains: searchQuery, mode: 'insensitive' } } },
        { seller: { email: { contains: searchQuery, mode: 'insensitive' } } },
      ]
    }

    const [totalCount, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        include: {
          buyer: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          seller: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
          items: {
            include: {
              product: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        ...(viewAll ? {} : { skip: (page - 1) * limit, take: limit }),
      }),
      prisma.order.updateMany({
        where: { isRead: false },
        data: { isRead: true }
      }),
    ])

    const totalPages = viewAll ? 1 : Math.max(Math.ceil(totalCount / limit), 1)

    res.json({
      orders,
      pagination: {
        page: viewAll ? 1 : page,
        limit: viewAll ? totalCount : limit,
        totalCount,
        totalPages,
        viewAll,
      },
    })
  } catch (error) {
    console.error('Get orders error:', error)
    res.status(500).json({ error: 'Failed to fetch orders' })
  }
})

// Recheck payment status (Audit only - read only)
router.get('/orders/:id/recheck-payment', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params
    const order = await prisma.order.findUnique({
      where: { id },
      include: { buyer: true }
    })

    if (!order) {
      return res.status(404).json({ error: 'Order not found' })
    }

    const gateway = order.paymentMethod
    let gatewayResponse: any = null

    if (gateway === 'stripe' && order.stripePaymentId) {
      const creds = await getGatewayCredentials('stripe')
      const stripe = new Stripe(creds.secretKey || process.env.STRIPE_SECRET_KEY || '', {
        apiVersion: '2023-10-16'
      })
      gatewayResponse = await stripe.paymentIntents.retrieve(order.stripePaymentId)
    } else if (gateway === 'toyyibpay' && order.toyyibpayBillCode) {
      const creds = await getGatewayCredentials('toyyibpay')
      const env = await getGatewayEnvironment('toyyibpay')
      const apiUrl = env === 'sandbox'
        ? 'https://dev.toyyibpay.com/index.php/api'
        : 'https://toyyibpay.com/index.php/api'

      const response = await axios.post(`${apiUrl}/getBillTransactions`, new URLSearchParams({
        userSecretKey: creds.secretKey,
        billCode: order.toyyibpayBillCode
      }).toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      })
      gatewayResponse = response.data

    } else {
      return res.status(400).json({ error: 'Order has no gateway tracking ID or uses non-gateway method' })
    }

    res.json({
      gateway,
      status: gatewayResponse?.status || gatewayResponse?.StatCode || (gatewayResponse?.requery_success ? 'captured' : 'pending'),
      raw: gatewayResponse
    })
  } catch (error: any) {
    console.error('Recheck payment error:', error)
    res.status(500).json({
      error: 'Failed to recheck payment with gateway',
      details: error.message
    })
  }
})

// Get disputes
router.get('/disputes', async (req: AuthRequest, res) => {
  try {
    const showAll = req.query.all === 'true'
    const disputes = await prisma.dispute.findMany({
      where: showAll ? undefined : { status: 'escalated' },
      include: {
        order: {
          include: {
            items: {
              include: {
                product: true,
              },
            },
          },
        },
        buyer: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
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

// Resolve dispute
router.post(
  '/disputes/:id/resolve',
  strictRateLimiter,
  sanitizeInput,
  [body('resolution').trim().notEmpty().isLength({ max: 2000 }).escape()],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params
      const { resolution } = req.body

      const existing = await prisma.dispute.findUnique({ where: { id } })
      if (!existing) {
        return res.status(404).json({ error: 'Dispute not found' })
      }

      if (existing.status !== 'escalated') {
        return res.status(400).json({ error: 'Dispute is not escalated' })
      }

      const dispute = await prisma.dispute.update({
        where: { id },
        data: {
          status: 'resolved_by_admin',
          resolution,
          resolvedBy: req.userId!,
          resolvedAt: new Date(),
        },
      })

      res.json(dispute)
    } catch (error) {
      console.error('Resolve dispute error:', error)
      res.status(500).json({ error: 'Failed to resolve dispute' })
    }
  }
)

// Update user
router.put('/users/:id', strictRateLimiter, sanitizeInput, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params

    // Validate ID format
    if (!id || typeof id !== 'string' || id.length > 100) {
      return res.status(400).json({ error: 'Invalid user ID' })
    }

    const { isSeller, isAdmin, email, password, isBanned, banReason } = req.body

    const updateData: any = {}

    if (isSeller !== undefined) {
      if (typeof isSeller !== 'boolean') {
        return res.status(400).json({ error: 'Invalid isSeller value' })
      }
      updateData.isSeller = isSeller
    }
    if (isAdmin !== undefined) {
      if (typeof isAdmin !== 'boolean') {
        return res.status(400).json({ error: 'Invalid isAdmin value' })
      }
      updateData.isAdmin = isAdmin
    }
    if (isBanned !== undefined) {
      if (typeof isBanned !== 'boolean') {
        return res.status(400).json({ error: 'Invalid isBanned value' })
      }
      updateData.isBanned = isBanned
    }
    if (banReason !== undefined) {
      if (typeof banReason !== 'string' || banReason.length > 1000) {
        return res.status(400).json({ error: 'Invalid ban reason' })
      }
      updateData.banReason = banReason.trim()
    }
    if (email !== undefined) {
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Invalid email format' })
      }
      updateData.email = email.toLowerCase().trim()
    }
    if (password !== undefined) {
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' })
      }
      if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
        return res.status(400).json({ error: 'Password must contain uppercase, lowercase, and number' })
      }
      updateData.password = await bcrypt.hash(password, 10)
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        phoneNumber: true,
        firstName: true,
        lastName: true,
        isSeller: true,
        isAdmin: true,
        isBanned: true,
        banReason: true,
        wallet: {
          select: {
            balance: true,
          },
        },
      },
    })

    res.json(user)
  } catch (error: any) {
    console.error('Update user error:', error)
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Email already exists' })
    }
    res.status(500).json({ error: 'Failed to update user' })
  }
})

// Delete user (Admin only, guarded)
router.delete('/users/:id', strictRateLimiter, sanitizeInput, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params

    if (!id || typeof id !== 'string' || id.length > 100) {
      return res.status(400).json({ error: 'Invalid user ID' })
    }

    if (id === req.userId) {
      return res.status(400).json({ error: 'You cannot delete your own admin account' })
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        isAdmin: true,
      },
    })

    if (!existing) {
      return res.status(404).json({ error: 'User not found' })
    }

    if (existing.isAdmin) {
      return res.status(400).json({ error: 'Admin accounts cannot be deleted' })
    }

    const [
      productCount,
      buyerOrderCount,
      sellerOrderCount,
      transactionCount,
      withdrawalCount,
      buyerDisputeCount,
      sellerDisputeCount,
    ] = await Promise.all([
      prisma.product.count({ where: { sellerId: id } }),
      prisma.order.count({ where: { buyerId: id } }),
      prisma.order.count({ where: { sellerId: id } }),
      prisma.transaction.count({ where: { userId: id } }),
      prisma.withdrawal.count({ where: { userId: id } }),
      prisma.dispute.count({ where: { buyerId: id } }),
      prisma.dispute.count({ where: { sellerId: id } }),
    ])

    const hasBusinessHistory =
      productCount > 0 ||
      buyerOrderCount > 0 ||
      sellerOrderCount > 0 ||
      transactionCount > 0 ||
      withdrawalCount > 0 ||
      buyerDisputeCount > 0 ||
      sellerDisputeCount > 0

    if (hasBusinessHistory) {
      return res.status(400).json({
        error: 'Cannot delete this user because they have existing marketplace records. Ban the user instead.',
      })
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.updateMany({
        where: { referredBy: id },
        data: { referredBy: null },
      })

      await tx.cart.deleteMany({ where: { userId: id } })
      await tx.wallet.deleteMany({ where: { userId: id } })
      await tx.user.delete({ where: { id } })
    })

    res.json({ success: true })
  } catch (error) {
    console.error('Delete user error:', error)
    res.status(500).json({ error: 'Failed to delete user' })
  }
})

// Get platform config
router.get('/config', async (req: AuthRequest, res) => {
  try {
    let config = await prisma.platformConfig.findFirst()

    if (!config) {
      config = await prisma.platformConfig.create({
        data: {
          platformFee: 5,
          referralBonus: 5,
          defaultCurrency: 'MYR',
        },
      })
    }

    res.json(config)
  } catch (error) {
    console.error('Get config error:', error)
    res.status(500).json({ error: 'Failed to fetch config' })
  }
})

// Update platform config
router.put(
  '/config',
  strictRateLimiter,
  sanitizeInput,
  [
    body('platformFee').optional().isFloat({ min: 0, max: 100 }),
    body('referralBonus').optional().isFloat({ min: 0, max: 100 }),
    body('defaultCurrency').optional().isString().isLength({ min: 3, max: 3 }),
    body('termsContent').optional().isString(),
    body('privacyContent').optional().isString(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { platformFee, referralBonus, defaultCurrency } = req.body

      let config = await prisma.platformConfig.findFirst()

      if (!config) {
        config = await prisma.platformConfig.create({
          data: {
            platformFee: platformFee || 5,
            referralBonus: referralBonus || 5,
            defaultCurrency: defaultCurrency || 'MYR',
          },
        })
      } else {
        config = await prisma.platformConfig.update({
          where: { id: config.id },
          data: {
            ...(platformFee !== undefined && { platformFee }),
            ...(referralBonus !== undefined && { referralBonus }),
            ...(defaultCurrency !== undefined && { defaultCurrency }),
            ...(req.body.termsContent !== undefined && {
              termsContent: req.body.termsContent,
              termsUpdatedAt: new Date()
            }),
            ...(req.body.privacyContent !== undefined && {
              privacyContent: req.body.privacyContent,
              privacyUpdatedAt: new Date()
            }),
          },
        })
      }

      res.json(config)
    } catch (error) {
      console.error('Update config error:', error)
      res.status(500).json({ error: 'Failed to update config' })
    }
  }
)

// Get platform stats
router.get('/stats', async (req: AuthRequest, res) => {
  try {
    const [users, sellers, products, orders, totalRevenue, pendingWithdrawals, pendingSellerApplications] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isSeller: true } }),
      prisma.product.count({ where: { isActive: true, isDeleted: false } }),
      prisma.order.count(),
      prisma.order.aggregate({
        _sum: {
          platformFee: true,
        },
      }),
      prisma.withdrawal.count({ where: { status: 'pending' } }),
      prisma.sellerApplication.count({ where: { status: 'pending' } }),
    ])

    res.json({
      users,
      sellers,
      products,
      orders,
      totalRevenue: totalRevenue._sum.platformFee || 0,
      pendingWithdrawals,
      pendingSellerApplications,
    })
  } catch (error) {
    console.error('Get stats error:', error)
    res.status(500).json({ error: 'Failed to fetch stats' })
  }
})

// Get all withdrawals
router.get('/withdrawals', async (req: AuthRequest, res) => {
  try {
    const withdrawals = await prisma.withdrawal.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            wallet: {
              select: {
                balance: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(withdrawals)
  } catch (error) {
    console.error('Get withdrawals error:', error)
    res.status(500).json({ error: 'Failed to fetch withdrawals' })
  }
})

// Set withdrawal to processing (Admin is reviewing/transferring)
router.post(
  '/withdrawals/:id/approve',
  strictRateLimiter,
  sanitizeInput,
  async (req: AuthRequest, res) => {
    try {
      const { id } = req.params

      const withdrawal = await prisma.withdrawal.findUnique({
        where: { id },
      })

      if (!withdrawal) {
        return res.status(404).json({ error: 'Withdrawal not found' })
      }

      if (withdrawal.status !== 'pending') {
        return res.status(400).json({ error: 'Withdrawal is not pending' })
      }

      // Update withdrawal status to processing
      const updatedWithdrawal = await prisma.withdrawal.update({
        where: { id },
        data: {
          status: 'processing',
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      res.json(updatedWithdrawal)
    } catch (error) {
      console.error('Approve withdrawal error:', error)
      res.status(500).json({ error: 'Failed to update withdrawal status' })
    }
  }
)

// Complete withdrawal (Funds have been transferred)
router.post(
  '/withdrawals/:id/complete',
  strictRateLimiter,
  sanitizeInput,
  async (req: AuthRequest, res) => {
    try {
      const { id } = req.params
      const { stripePayoutId } = req.body

      const withdrawal = await prisma.withdrawal.findUnique({
        where: { id },
      })

      if (!withdrawal) {
        return res.status(404).json({ error: 'Withdrawal not found' })
      }

      if (withdrawal.status !== 'processing') {
        return res.status(400).json({ error: 'Withdrawal is not in processing status' })
      }

      // Update withdrawal status to completed
      const updatedWithdrawal = await prisma.withdrawal.update({
        where: { id },
        data: {
          status: 'completed',
          stripePayoutId: stripePayoutId || null,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      })

      res.json(updatedWithdrawal)
    } catch (error) {
      console.error('Complete withdrawal error:', error)
      res.status(500).json({ error: 'Failed to complete withdrawal' })
    }
  }
)

// Reject withdrawal (refunds the user)
router.post(
  '/withdrawals/:id/reject',
  strictRateLimiter,
  sanitizeInput,
  [body('reason').trim().notEmpty().isLength({ max: 500 }).escape()],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params
      const { reason } = req.body

      const result = await prisma.$transaction(async (tx) => {
        const withdrawal = await tx.withdrawal.findUnique({
          where: { id },
        })

        if (!withdrawal) {
          throw new Error('Withdrawal not found')
        }

        if (withdrawal.status !== 'pending') {
          throw new Error('Withdrawal is not pending')
        }

        // Refund the amount to user's wallet
        const wallet = await tx.wallet.findUnique({
          where: { userId: withdrawal.userId },
        })

        if (!wallet) {
          throw new Error('User wallet not found')
        }

        await tx.wallet.update({
          where: { userId: withdrawal.userId },
          data: {
            balance: { increment: Number(withdrawal.amount) },
          },
        })

        // Create refund transaction
        await tx.transaction.create({
          data: {
            userId: withdrawal.userId,
            walletId: wallet.id,
            type: 'refund' as const,
            amount: Number(withdrawal.amount),
            description: `Withdrawal rejected: ${reason}`,
          },
        })

        // Update withdrawal status
        const updatedWithdrawal = await tx.withdrawal.update({
          where: { id },
          data: {
            status: 'rejected',
            reason,
          },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        })

        return updatedWithdrawal
      })

      res.json(result)
    } catch (error: any) {
      console.error('Reject withdrawal error:', error)
      res.status(400).json({ error: error.message || 'Failed to reject withdrawal' })
    }
  }
)

// Get all products (Admin only)
router.get('/products', async (req: AuthRequest, res) => {
  try {
    const products = await prisma.product.findMany({
      include: {
        seller: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
        category: true,
        _count: {
          select: {
            orderItems: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(products)
  } catch (error) {
    console.error('Get admin products error:', error)
    res.status(500).json({ error: 'Failed to fetch products' })
  }
})


// Get dashboard data (Unified endpoint)
router.get('/dashboard-data', async (req: AuthRequest, res) => {
  try {
    const today = new Date()
    const last7Days = new Date(today)
    last7Days.setDate(today.getDate() - 7)

    // Parallel fetch for all data
    const [
      usersCount,
      revenueCount,
      ordersCount,
      productsCount,
      pendingWithdrawalsCount,
      pendingSellerAppsCount,
      escalatedDisputesCount,
      recentUsers,
      recentOrders,
      recentSellerApps,
      recentWithdrawals,
      dailyStats
    ] = await Promise.all([
      // 1. Basic Stats
      prisma.user.count(),
      prisma.order.aggregate({ _sum: { platformFee: true } }),
      prisma.order.count(),
      prisma.product.count({ where: { isActive: true, isDeleted: false } }),

      // 2. Pending Actions
      prisma.withdrawal.count({ where: { status: 'pending' } }),
      prisma.sellerApplication.count({ where: { status: 'pending' } }),
      prisma.dispute.count({ where: { status: 'escalated' } }),

      // 3. Recent Activity Sources
      prisma.user.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, firstName: true, lastName: true, createdAt: true }
      }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { buyer: { select: { firstName: true, lastName: true } } }
      }),
      prisma.sellerApplication.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { firstName: true, lastName: true } } }
      }),
      prisma.withdrawal.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { firstName: true, lastName: true } } }
      }),

      // 4. Chart Data (Last 7 Days)
      prisma.order.findMany({
        where: { createdAt: { gte: last7Days } },
        select: { createdAt: true, platformFee: true }
      })
    ])

    // Process Recent Activity
    const activities = [
      ...recentUsers.map(u => ({
        type: 'user',
        title: 'New User Registered',
        description: `${u.firstName} ${u.lastName} joined the platform.`,
        date: u.createdAt,
        id: u.id
      })),
      ...recentOrders.map(o => ({
        type: 'order',
        title: 'New Order Placed',
        description: `Order #${o.id.slice(0, 8)} by ${o.buyer.firstName} ${o.buyer.lastName}`,
        date: o.createdAt,
        id: o.id
      })),
      ...recentSellerApps.map(s => ({
        type: 'seller_app',
        title: 'New Seller Application',
        description: `${s.user.firstName} ${s.user.lastName} applied to be a seller.`,
        date: s.createdAt,
        id: s.id
      })),
      ...recentWithdrawals.map(w => ({
        type: 'withdrawal',
        title: 'New Withdrawal Request',
        description: `${w.user.firstName} ${w.user.lastName} requested withdrawal.`,
        date: w.createdAt,
        id: w.id
      }))
    ]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 10)

    // Process Chart Data
    const chartData = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().split('T')[0] // YYYY-MM-DD

      const dayOrders = dailyStats.filter(s =>
        s.createdAt.toISOString().startsWith(dateStr)
      )

      chartData.push({
        date: d.toLocaleDateString(undefined, { weekday: 'short' }), // Mon, Tue
        revenue: dayOrders.reduce((sum, o) => sum + (Number(o.platformFee) || 0), 0),
        orders: dayOrders.length
      })
    }

    res.json({
      stats: {
        totalUsers: usersCount,
        totalRevenue: revenueCount._sum.platformFee || 0,
        totalOrders: ordersCount,
        activeProducts: productsCount
      },
      pendingActions: {
        withdrawals: pendingWithdrawalsCount,
        sellerApps: pendingSellerAppsCount,
        disputes: escalatedDisputesCount
      },
      recentActivity: activities,
      charts: chartData
    })

  } catch (error) {
    console.error('Get dashboard data error:', error)
    res.status(500).json({ error: 'Failed to fetch dashboard data' })
  }
})

export default router
