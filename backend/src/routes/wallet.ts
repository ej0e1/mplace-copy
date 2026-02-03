import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'

const router = express.Router()

router.use(authenticate)

// Get wallet balance
router.get('/balance', async (req: AuthRequest, res) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.userId! },
      include: {
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    })

    if (!wallet) {
      return res.status(404).json({ error: 'Wallet not found' })
    }

    res.json(wallet)
  } catch (error) {
    console.error('Get wallet error:', error)
    res.status(500).json({ error: 'Failed to fetch wallet' })
  }
})

// Get transactions
router.get('/transactions', async (req: AuthRequest, res) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.userId! },
    })

    if (!wallet) {
      return res.status(404).json({ error: 'Wallet not found' })
    }

    const transactions = await prisma.transaction.findMany({
      where: { walletId: wallet.id },
      include: {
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

export default router
