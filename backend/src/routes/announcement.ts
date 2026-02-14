import express from 'express'
import { body, validationResult } from 'express-validator'
import { prisma } from '../utils/prisma'
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth'
import { sanitizeInput, strictRateLimiter } from '../middleware/security'

const router = express.Router()

const DEFAULT_ANNOUNCEMENT = {
  enabled: true,
  text: 'Referral system is live! Earn 50% lifetime share!',
  fontSize: '14px',
  fontWeight: 'medium',
  textColor: '#d1d5db',
  backgroundColor: '#111827',
  icon: 'Gift',
  link: null,
}

async function getOrCreateAnnouncement() {
  let announcement = await prisma.siteAnnouncement.findFirst({
    orderBy: { updatedAt: 'desc' },
  })

  if (!announcement) {
    announcement = await prisma.siteAnnouncement.create({
      data: DEFAULT_ANNOUNCEMENT,
    })
  }

  return announcement
}

router.get('/', authenticate, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    res.setHeader('Pragma', 'no-cache')
    res.setHeader('Expires', '0')
    res.setHeader('Surrogate-Control', 'no-store')

    const announcement = await getOrCreateAnnouncement()
    res.json(announcement)
  } catch (error) {
    console.error('Get announcement error:', error)
    res.status(500).json({ error: 'Failed to fetch announcement' })
  }
})

router.put(
  '/',
  authenticate,
  requireAdmin,
  strictRateLimiter,
  sanitizeInput,
  [
    body('enabled').isBoolean(),
    body('text').isString().trim().isLength({ min: 1, max: 300 }),
    body('fontSize').isIn(['12px', '14px', '16px', '18px', '20px']),
    body('fontWeight').isIn(['normal', 'medium', 'bold']),
    body('textColor').matches(/^#([0-9A-Fa-f]{6})$/),
    body('backgroundColor').matches(/^#([0-9A-Fa-f]{6})$/),
    body('icon').optional({ nullable: true }).isString().isLength({ max: 50 }),
    body('link').optional({ nullable: true }).isURL({ require_protocol: true }).isLength({ max: 500 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const current = await getOrCreateAnnouncement()

      const announcement = await prisma.$transaction(async (tx) => {
        const updated = await tx.siteAnnouncement.update({
          where: { id: current.id },
          data: {
            enabled: req.body.enabled,
            text: req.body.text,
            fontSize: req.body.fontSize,
            fontWeight: req.body.fontWeight,
            textColor: req.body.textColor,
            backgroundColor: req.body.backgroundColor,
            icon: req.body.icon || null,
            link: req.body.link || null,
          },
        })

        // Keep only one active announcement even if extra rows exist.
        await tx.siteAnnouncement.updateMany({
          where: {
            id: { not: updated.id },
            enabled: true,
          },
          data: { enabled: false },
        })

        return updated
      })

      res.json(announcement)
    } catch (error) {
      console.error('Update announcement error:', error)
      res.status(500).json({ error: 'Failed to update announcement' })
    }
  }
)

export default router
