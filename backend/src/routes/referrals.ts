import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'

const router = express.Router()

router.use(authenticate)

// Get referral stats
router.get('/stats', async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: {
        referralCode: true,
      },
    })

    if (!user || !user.referralCode) {
      return res.status(404).json({ error: 'Referral code not found' })
    }

    // Count referrals
    const referralCount = await prisma.user.count({
      where: { referredBy: req.userId! },
    })

    // Get referral earnings
    const referralTransactions = await prisma.transaction.findMany({
      where: {
        userId: req.userId!,
        type: 'referral_bonus',
      },
    })

    const totalEarnings = referralTransactions.reduce(
      (sum, tx) => sum + Number(tx.amount),
      0
    )

    // Get referred users
    const referredUsers = await prisma.user.findMany({
      where: { referredBy: req.userId! },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json({
      referralCode: user.referralCode,
      referralCount,
      totalEarnings,
      referredUsers,
    })
  } catch (error) {
    console.error('Get referral stats error:', error)
    res.status(500).json({ error: 'Failed to fetch referral stats' })
  }
})

export default router
