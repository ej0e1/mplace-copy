import express from 'express'
import { body, validationResult } from 'express-validator'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

router.post(
  '/',
  authenticate,
  sanitizeInput,
  [
    body('orderId').isString().isLength({ min: 1, max: 100 }),
    body('productId').isString().isLength({ min: 1, max: 100 }),
    body('rating').isInt({ min: 1, max: 5 }),
    body('reviewText').optional({ nullable: true }).isString().isLength({ max: 2000 }),
    body('buyerId').optional().isString().isLength({ min: 1, max: 100 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const buyerId = req.userId!
      const { orderId, productId, rating, reviewText, buyerId: buyerIdFromBody } = req.body

      if (buyerIdFromBody && buyerIdFromBody !== buyerId) {
        return res.status(403).json({ error: 'Buyer mismatch' })
      }

      const result = await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          include: {
            items: {
              select: { id: true, productId: true },
            },
          },
        })

        if (!order) {
          throw new Error('Order not found')
        }
        if (order.buyerId !== buyerId) {
          throw new Error('Not authorized to review this order')
        }
        if (order.status !== 'completed') {
          throw new Error('Order is not completed')
        }
        if (!order.eligibleForReview) {
          throw new Error('Order is not eligible for review')
        }

        const hasProductInOrder = order.items.some((item) => item.productId === productId)
        if (!hasProductInOrder) {
          throw new Error('Product does not belong to this order')
        }

        const existingReview = await tx.productReview.findUnique({
          where: {
            orderId_productId_buyerId: {
              orderId,
              productId,
              buyerId,
            },
          },
        })
        if (existingReview) {
          throw new Error('Review already submitted for this order item')
        }

        const review = await tx.productReview.create({
          data: {
            orderId,
            productId,
            buyerId,
            rating: Number(rating),
            reviewText: reviewText?.trim() || null,
          },
        })

        const ratingStats = await tx.productReview.aggregate({
          where: { productId },
          _avg: { rating: true },
          _count: { rating: true },
        })

        await tx.product.update({
          where: { id: productId },
          data: {
            averageRating: ratingStats._avg.rating || 0,
            totalReviews: ratingStats._count.rating,
          },
        })

        const reviewedProductIds = await tx.productReview.findMany({
          where: { orderId, buyerId },
          select: { productId: true },
        })
        const reviewedSet = new Set(reviewedProductIds.map((r) => r.productId))
        const allOrderItemsReviewed = order.items.every((item) => reviewedSet.has(item.productId))

        if (allOrderItemsReviewed) {
          await tx.order.update({
            where: { id: orderId },
            data: { eligibleForReview: false },
          })
        }

        return review
      })

      return res.status(201).json(result)
    } catch (error: any) {
      console.error('Create review error:', error)

      if (error?.code === 'P2002') {
        return res.status(409).json({ error: 'Review already submitted for this order item' })
      }

      if (typeof error?.message === 'string') {
        if (error.message === 'Order not found') return res.status(404).json({ error: error.message })
        if (error.message.includes('not completed')) return res.status(400).json({ error: error.message })
        if (error.message.includes('eligible')) return res.status(400).json({ error: error.message })
        if (error.message.includes('already submitted')) return res.status(409).json({ error: error.message })
        if (error.message.includes('Not authorized')) return res.status(403).json({ error: error.message })
        if (error.message.includes('does not belong')) return res.status(400).json({ error: error.message })
      }

      return res.status(500).json({ error: 'Failed to submit review' })
    }
  }
)

export default router

