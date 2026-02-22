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

    const ratings = await prisma.productReview.aggregate({
      where: {
        product: {
          sellerId,
        },
      },
      _avg: {
        rating: true,
      },
      _count: {
        rating: true,
      },
    })

    const averageRating = Number(ratings._avg.rating || 0)
    const reviewCount = ratings._count.rating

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

// PUBLIC ROUTE: Get seller reviews (paginated)
router.get('/profile/:id/reviews', async (req, res) => {
  try {
    const sellerId = req.params.id
    if (!sellerId || typeof sellerId !== 'string' || sellerId.length > 100) {
      return res.status(400).json({ error: 'Invalid seller ID' })
    }

    const rawPage = Number(req.query.page || 1)
    const rawLimit = Number(req.query.limit || 5)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 20) : 5
    const skip = (page - 1) * limit

    const where = {
      product: {
        sellerId,
      },
    }

    const [total, reviews] = await Promise.all([
      prisma.productReview.count({ where }),
      prisma.productReview.findMany({
        where,
        include: {
          buyer: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
          product: {
            select: {
              id: true,
              title: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ])

    return res.json({
      reviews: reviews.map((review) => ({
        id: review.id,
        productId: review.productId,
        productTitle: review.product.title,
        rating: review.rating,
        reviewText: review.reviewText,
        createdAt: review.createdAt,
        buyerName: `${review.buyer.firstName} ${review.buyer.lastName}`.trim(),
        verifiedPurchase: true,
      })),
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + reviews.length < total,
      },
    })
  } catch (error) {
    console.error('Get seller reviews error:', error)
    res.status(500).json({ error: 'Failed to fetch seller reviews' })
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
      (sum, order) => sum + Number(order.sellerAmount?.toString() || '0'),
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
      (sum, order) => sum + Number(order.sellerAmount?.toString() || '0'),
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

    // Pending orders count (pending, processing, pending_delivery)
    const pendingOrdersCount = pendingOrders.length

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
      pendingOrdersCount,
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
        variants: {
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        },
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

// Get seller's pending manual delivery items (flattened)
router.get('/manual-orders', async (req: AuthRequest, res) => {
  try {
    const items = await prisma.orderItem.findMany({
      where: {
        deliveryContent: null,
        product: {
          sellerId: req.userId!,
          deliveryType: 'MANUAL',
        },
        order: {
          status: { in: ['pending_delivery', 'completed'] } // Items can be pending even if order is partially completed
        }
      },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            imageUrl: true,
            deliveryType: true,
            price: true,
          },
        },
        order: {
          include: {
            buyer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          }
        }
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(items)
  } catch (error) {
    console.error('Get manual orders error:', error)
    res.status(500).json({ error: 'Failed to fetch manual items' })
  }
})

// Deliver a specific manual order item to buyer
router.post('/order-items/:id/deliver', async (req: AuthRequest, res) => {
  try {
    const itemId = req.params.id
    const sellerId = req.userId!

    // Find the order item
    const item = await prisma.orderItem.findUnique({
      where: { id: itemId },
      include: {
        order: {
          include: {
            buyer: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            items: true,
          },
        },
        product: true,
      },
    })

    if (!item) {
      return res.status(404).json({ error: 'Order item not found' })
    }

    const { order } = item

    // Check authorization - must be seller or admin
    if (order.sellerId !== sellerId && !req.isAdmin) {
      return res.status(403).json({ error: 'Not authorized to deliver this item' })
    }

    // Check if already delivered
    if (item.deliveryContent) {
      return res.status(400).json({ error: 'Item already delivered' })
    }

    const { content } = req.body
    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Delivery content is required' })
    }

    // Calculate item-specific seller amount
    // Pro-rate the order's sellerAmount based on this item's share of the totalAmount
    const itemTotal = Number(item.price) * item.quantity
    const orderTotal = Number(order.totalAmount)
    const itemShare = itemTotal / orderTotal
    const itemSellerAmount = Number(order.sellerAmount) * itemShare

    // Update item and potentially the whole order in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update order item content
      const updatedItem = await tx.orderItem.update({
        where: { id: itemId },
        data: {
          deliveryContent: content.trim(),
        },
      })

      // 2. Check if all items in the order are now delivered
      const allItems = await tx.orderItem.findMany({
        where: { orderId: order.id },
        include: { product: true }
      })

      // An item is delivered if it's AUTO (fulfilled) or MANUAL (has content)
      // Actually, we should check if all MANUAL items now have content.
      // And we know AUTO items are fulfilled at purchase (or they wouldn't be in library correctly)
      const allManualDelivered = allItems
        .filter((i: any) => i.product.deliveryType === 'MANUAL')
        .every((i: any) => i.deliveryContent !== null)

      let finalOrder = order
      if (allManualDelivered && order.status !== 'completed') {
        finalOrder = await tx.order.update({
          where: { id: order.id },
          data: {
            status: 'completed',
            deliveredAt: new Date(),
            eligibleForReview: true,
          },
          include: {
            buyer: true,
            items: { include: { product: true } }
          }
        })
      }

      // 3. Credit seller wallet for this specific item
      const sellerWallet = await tx.wallet.findUnique({
        where: { userId: order.sellerId },
      })

      if (sellerWallet) {
        await tx.wallet.update({
          where: { userId: order.sellerId },
          data: {
            balance: { increment: itemSellerAmount },
          },
        })

        await tx.transaction.create({
          data: {
            userId: order.sellerId,
            walletId: sellerWallet.id,
            type: 'sale',
            amount: itemSellerAmount,
            description: `Manual delivery: ${item.product?.title || 'Unknown Product'} (Order #${order.id.slice(0, 8)})`,
            orderId: order.id,
          },
        })
      }

      // 4. Credit referral bonus when the entire order is now completed
      if (allManualDelivered && order.status !== 'completed') {
        const buyer = await tx.user.findUnique({
          where: { id: order.buyerId },
          select: { referredBy: true },
        })

        if (buyer?.referredBy) {
          const referrerWallet = await tx.wallet.findUnique({ where: { userId: buyer.referredBy } })
          if (referrerWallet) {
            const platformConfig = await tx.platformConfig.findFirst()
            const referralBonusPercent = platformConfig ? Number(platformConfig.referralBonus) : 5
            const referralBonus = (Number(order.totalAmount) * referralBonusPercent) / 100

            await tx.wallet.update({
              where: { userId: buyer.referredBy },
              data: { balance: { increment: referralBonus } },
            })
            await tx.transaction.create({
              data: {
                userId: buyer.referredBy,
                walletId: referrerWallet.id,
                type: 'referral_bonus',
                amount: referralBonus,
                description: `Referral bonus from order #${order.id.slice(0, 8)}`,
                orderId: order.id,
              },
            })
          }
        }
      }

      return { updatedItem, finalOrder }
    })

    res.json({
      message: 'Item delivered successfully',
      item: result.updatedItem,
      order: result.finalOrder
    })
  } catch (error) {
    console.error('Deliver item error:', error)
    res.status(500).json({ error: 'Failed to deliver item' })
  }
})

// Deliver a manual order to buyer (Legacy/Convenience: delivers ALL pending manual items in one go)
router.post('/orders/:id/deliver', async (req: AuthRequest, res) => {
  try {
    const orderId = req.params.id
    const sellerId = req.userId!

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          where: {
            deliveryContent: null,
            product: { deliveryType: 'MANUAL' }
          },
          include: { product: true }
        }
      }
    })

    if (!order) return res.status(404).json({ error: 'Order not found' })
    if (order.sellerId !== sellerId && !req.isAdmin) return res.status(403).json({ error: 'Not authorized' })
    if (order.items.length === 0) return res.status(400).json({ error: 'No pending manual items in this order' })

    const { content } = req.body
    if (!content) return res.status(400).json({ error: 'Delivery content is required' })

    // If multiple items, we apply same content to all or just fail? 
    // To be safe and isolated, we prefer item-level. But for legacy compatibility:
    const result = await prisma.$transaction(async (tx) => {
      // Deliver all pending manual items
      for (const item of order.items) {
        await tx.orderItem.update({
          where: { id: item.id },
          data: { deliveryContent: content.trim() }
        })

        // Credit seller per item
        const itemTotal = Number(item.price) * item.quantity
        const itemShare = itemTotal / Number(order.totalAmount)
        const itemSellerAmount = Number(order.sellerAmount) * itemShare

        const sellerWallet = await tx.wallet.findUnique({ where: { userId: sellerId } })
        if (sellerWallet) {
          await tx.wallet.update({
            where: { userId: sellerId },
            data: { balance: { increment: itemSellerAmount } }
          })
          await tx.transaction.create({
            data: {
              userId: sellerId,
              walletId: sellerWallet.id,
              type: 'sale',
              amount: itemSellerAmount,
              description: `Legacy order delivery: ${item.product?.title || 'Unknown Product'}`,
              orderId: order.id
            }
          })
        }
      }

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'completed',
          deliveredAt: new Date(),
          eligibleForReview: true,
          deliveryContent: content.trim(), // Keep for legacy
        },
        include: { items: { include: { product: true } }, buyer: true }
      })

      // Credit referral bonus on order completion
      const buyer = await tx.user.findUnique({
        where: { id: order.buyerId },
        select: { referredBy: true },
      })

      if (buyer?.referredBy) {
        const referrerWallet = await tx.wallet.findUnique({ where: { userId: buyer.referredBy } })
        if (referrerWallet) {
          const platformConfig = await tx.platformConfig.findFirst()
          const referralBonusPercent = platformConfig ? Number(platformConfig.referralBonus) : 5
          const referralBonus = (Number(order.totalAmount) * referralBonusPercent) / 100

          await tx.wallet.update({
            where: { userId: buyer.referredBy },
            data: { balance: { increment: referralBonus } },
          })
          await tx.transaction.create({
            data: {
              userId: buyer.referredBy,
              walletId: referrerWallet.id,
              type: 'referral_bonus',
              amount: referralBonus,
              description: `Referral bonus from order #${order.id.slice(0, 8)}`,
              orderId: order.id,
            },
          })
        }
      }

      return updatedOrder
    })

    res.json({ message: 'Order items delivered successfully', order: result })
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
        bankName: true,
        accountHolderName: true,
        accountNumber: true,
      },
    })

    res.json({
      businessName: user?.businessName || '',
      businessDescription: user?.businessDescription || '',
      contactEmail: user?.contactEmail || '',
      bankName: user?.bankName || '',
      accountHolderName: user?.accountHolderName || '',
      accountNumber: user?.accountNumber || '',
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
  body('bankName').optional().trim().isLength({ max: 100 }).escape(),
  body('accountHolderName').optional().trim().isLength({ max: 100 }).escape(),
  body('accountNumber').optional().trim().isLength({ max: 50 }).escape(),
], async (req: AuthRequest, res) => {
  try {
    console.log('Seller settings update request:', JSON.stringify(req.body))

    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      console.log('Validation errors:', JSON.stringify(errors.array()))
      return res.status(400).json({ errors: errors.array() })
    }

    const { businessName, businessDescription, contactEmail, bankName, accountHolderName, accountNumber } = req.body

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
    if (bankName !== undefined) {
      updateData.bankName = bankName === '' ? null : bankName
    }
    if (accountHolderName !== undefined) {
      updateData.accountHolderName = accountHolderName === '' ? null : accountHolderName
    }
    if (accountNumber !== undefined) {
      updateData.accountNumber = accountNumber === '' ? null : accountNumber
    }

    const updated = await prisma.user.update({
      where: { id: req.userId! },
      data: updateData,
      select: {
        businessName: true,
        businessDescription: true,
        contactEmail: true,
        bankName: true,
        accountHolderName: true,
        accountNumber: true,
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
