import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth'
import { sanitizeInput } from '../middleware/security'
import { body, validationResult } from 'express-validator'

const router = express.Router()

router.use(authenticate)

// Submit a seller application
router.post(
  '/apply',
  sanitizeInput,
  [
    body('businessName').optional().trim().isLength({ max: 200 }).escape(),
    body('businessDescription').optional().trim().isLength({ max: 2000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const userId = req.userId!
      const { businessName, businessDescription } = req.body

      // Check if user is already a seller
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { isSeller: true },
      })

      if (user?.isSeller) {
        return res.status(400).json({ error: 'You are already a seller' })
      }

      // Check for existing application
      const existingApplication = await prisma.sellerApplication.findUnique({
        where: { userId },
      })

      if (existingApplication) {
        if (existingApplication.status === 'pending') {
          return res.status(400).json({ error: 'You already have a pending application' })
        }
        if (existingApplication.status === 'approved') {
          return res.status(400).json({ error: 'Your application has already been approved' })
        }
        // If rejected, allow reapplication by updating the existing record
        const updated = await prisma.sellerApplication.update({
          where: { userId },
          data: {
            status: 'pending',
            businessName: businessName || null,
            businessDescription: businessDescription || null,
            reason: null,
            submittedAt: new Date(),
            reviewedAt: null,
            reviewedBy: null,
          },
        })
        return res.status(201).json({
          message: 'Seller application resubmitted successfully',
          application: updated,
        })
      }

      // Create new application
      const application = await prisma.sellerApplication.create({
        data: {
          userId,
          businessName: businessName || null,
          businessDescription: businessDescription || null,
        },
      })

      res.status(201).json({
        message: 'Seller application submitted successfully',
        application,
      })
    } catch (error) {
      console.error('Submit seller application error:', error)
      res.status(500).json({ error: 'Failed to submit seller application' })
    }
  }
)

// Get current user's application status
router.get('/status', async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!

    // Check if user is already a seller
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isSeller: true },
    })

    if (user?.isSeller) {
      return res.json({
        status: 'approved',
        isSeller: true,
        message: 'You are already a seller',
      })
    }

    const application = await prisma.sellerApplication.findUnique({
      where: { userId },
    })

    if (!application) {
      return res.json({
        status: 'none',
        isSeller: false,
        message: 'No application found',
      })
    }

    let message = ''
    switch (application.status) {
      case 'pending':
        message = 'Your seller application is under review. Please wait for admin approval.'
        break
      case 'approved':
        message = 'Your seller application has been approved!'
        break
      case 'rejected':
        message = application.reason 
          ? `Your seller application was rejected. Reason: ${application.reason}`
          : 'Your seller application was rejected.'
        break
    }

    res.json({
      status: application.status,
      isSeller: user?.isSeller || false,
      message,
      application: {
        id: application.id,
        businessName: application.businessName,
        businessDescription: application.businessDescription,
        submittedAt: application.submittedAt,
        reviewedAt: application.reviewedAt,
        reason: application.reason,
      },
    })
  } catch (error) {
    console.error('Get application status error:', error)
    res.status(500).json({ error: 'Failed to get application status' })
  }
})

// Admin: Get all seller applications
router.get('/admin/list', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { status } = req.query

    const where: any = {}
    if (status && ['pending', 'approved', 'rejected'].includes(status as string)) {
      where.status = status
    }

    const applications = await prisma.sellerApplication.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isSeller: true,
            createdAt: true,
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    })

    res.json(applications)
  } catch (error) {
    console.error('Get seller applications error:', error)
    res.status(500).json({ error: 'Failed to fetch seller applications' })
  }
})

// Admin: Approve a seller application
router.post('/admin/:id/approve', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params
    const adminId = req.userId!

    const application = await prisma.sellerApplication.findUnique({
      where: { id },
      include: { user: true },
    })

    if (!application) {
      return res.status(404).json({ error: 'Application not found' })
    }

    if (application.status !== 'pending') {
      return res.status(400).json({ error: 'Application has already been processed' })
    }

    // Update application and user in a transaction
    const [updatedApplication] = await prisma.$transaction([
      prisma.sellerApplication.update({
        where: { id },
        data: {
          status: 'approved',
          reviewedAt: new Date(),
          reviewedBy: adminId,
        },
      }),
      prisma.user.update({
        where: { id: application.userId },
        data: { isSeller: true },
      }),
    ])

    res.json({
      message: 'Seller application approved successfully',
      application: updatedApplication,
    })
  } catch (error) {
    console.error('Approve seller application error:', error)
    res.status(500).json({ error: 'Failed to approve seller application' })
  }
})

// Admin: Reject a seller application
router.post(
  '/admin/:id/reject',
  requireAdmin,
  sanitizeInput,
  [body('reason').optional().trim().isLength({ max: 500 }).escape()],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params
      const { reason } = req.body
      const adminId = req.userId!

      const application = await prisma.sellerApplication.findUnique({
        where: { id },
      })

      if (!application) {
        return res.status(404).json({ error: 'Application not found' })
      }

      if (application.status !== 'pending') {
        return res.status(400).json({ error: 'Application has already been processed' })
      }

      const updatedApplication = await prisma.sellerApplication.update({
        where: { id },
        data: {
          status: 'rejected',
          reason: reason || null,
          reviewedAt: new Date(),
          reviewedBy: adminId,
        },
      })

      res.json({
        message: 'Seller application rejected',
        application: updatedApplication,
      })
    } catch (error) {
      console.error('Reject seller application error:', error)
      res.status(500).json({ error: 'Failed to reject seller application' })
    }
  }
)

// Admin: Get application stats
router.get('/admin/stats', requireAdmin, async (req: AuthRequest, res) => {
  try {
    const [pending, approved, rejected, total] = await Promise.all([
      prisma.sellerApplication.count({ where: { status: 'pending' } }),
      prisma.sellerApplication.count({ where: { status: 'approved' } }),
      prisma.sellerApplication.count({ where: { status: 'rejected' } }),
      prisma.sellerApplication.count(),
    ])

    res.json({ pending, approved, rejected, total })
  } catch (error) {
    console.error('Get application stats error:', error)
    res.status(500).json({ error: 'Failed to fetch application stats' })
  }
})

export default router
