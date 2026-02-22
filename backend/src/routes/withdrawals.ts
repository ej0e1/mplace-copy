import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { normalizeToBase } from '../utils/exchangeRates'

const router = express.Router()
const MIN_WITHDRAWAL_AMOUNT = 20

router.use(authenticate)

// Get user withdrawals
router.get('/', async (req: AuthRequest, res) => {
  try {
    const withdrawals = await prisma.withdrawal.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
    })

    res.json(withdrawals)
  } catch (error) {
    console.error('Get withdrawals error:', error)
    res.status(500).json({ error: 'Failed to fetch withdrawals' })
  }
})

// Request withdrawal - reserves funds immediately
router.post(
  '/',
  sanitizeInput,
  [body('amount').isFloat({ min: MIN_WITHDRAWAL_AMOUNT, max: 999999.99 })],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { amount } = req.body
      const requestedAmount = parseFloat(amount)

      if (requestedAmount < MIN_WITHDRAWAL_AMOUNT) {
        const config = await prisma.platformConfig.findFirst({ select: { defaultCurrency: true } })
        const platformCurrency = config?.defaultCurrency || 'MYR'
        throw new Error(`Minimum withdrawal amount is ${platformCurrency} ${MIN_WITHDRAWAL_AMOUNT}`)
      }

      const config = await prisma.platformConfig.findFirst()
      const platformCurrency = config?.defaultCurrency || 'MYR'
      const withdrawalAmount = await normalizeToBase(requestedAmount, platformCurrency)

      // Use transaction to reserve funds atomically
      const result = await prisma.$transaction(async (tx) => {
        // 1. Fetch user to check bank details and phone verification
        const user = await tx.user.findUnique({
          where: { id: req.userId! },
          select: { bankName: true, accountHolderName: true, accountNumber: true, isPhoneVerified: true }
        })

        if (!user?.isPhoneVerified) {
          throw new Error('Please verify your phone number before making a withdrawal.')
        }

        if (!user?.bankName || !user?.accountNumber || !user?.accountHolderName) {
          throw new Error('Please complete your bank details in Settings before withdrawing.')
        }

        const bankSnapshot = JSON.stringify({
          bankName: user.bankName,
          accountHolderName: user.accountHolderName,
          accountNumber: user.accountNumber
        })

        // Check wallet balance
        const wallet = await tx.wallet.findUnique({
          where: { userId: req.userId! },
        })

        if (!wallet) {
          throw new Error('Wallet not found')
        }

        if (Number(wallet.balance) < withdrawalAmount) {
          throw new Error('Insufficient balance')
        }

        // Deduct balance immediately (reserve funds)
        await tx.wallet.update({
          where: { userId: req.userId! },
          data: {
            balance: { decrement: withdrawalAmount },
          },
        })

        // Create transaction record for the hold
        await tx.transaction.create({
          data: {
            userId: req.userId!,
            walletId: wallet.id,
            type: 'withdrawal',
            amount: -withdrawalAmount,
            description: 'Withdrawal request - funds reserved',
          },
        })

        // Create withdrawal request
        const withdrawal = await tx.withdrawal.create({
          data: {
            userId: req.userId!,
            amount: withdrawalAmount,
            status: 'pending',
            bankSnapshot
          },
        })

        return withdrawal
      })

      res.status(201).json(result)
    } catch (error: any) {
      console.error('Create withdrawal error:', error)
      res.status(400).json({ error: error.message || 'Failed to create withdrawal' })
    }
  }
)

// Cancel withdrawal request (user can cancel their own pending withdrawal)
router.post('/:id/cancel', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params

    const result = await prisma.$transaction(async (tx) => {
      const withdrawal = await tx.withdrawal.findUnique({
        where: { id },
      })

      if (!withdrawal) {
        throw new Error('Withdrawal not found')
      }

      if (withdrawal.userId !== req.userId!) {
        throw new Error('Not authorized')
      }

      if (withdrawal.status !== 'pending') {
        throw new Error('Can only cancel pending withdrawals')
      }

      // Refund the reserved amount
      const wallet = await tx.wallet.findUnique({
        where: { userId: req.userId! },
      })

      if (!wallet) {
        throw new Error('Wallet not found')
      }

      await tx.wallet.update({
        where: { userId: req.userId! },
        data: {
          balance: { increment: Number(withdrawal.amount) },
        },
      })

      // Create refund transaction record
      await tx.transaction.create({
        data: {
          userId: req.userId!,
          walletId: wallet.id,
          type: 'refund' as const,
          amount: Number(withdrawal.amount),
          description: 'Withdrawal cancelled - funds returned',
        },
      })

      // Update withdrawal status
      const updatedWithdrawal = await tx.withdrawal.update({
        where: { id },
        data: {
          status: 'rejected' as const,
          reason: 'Cancelled by user',
        },
      })

      return updatedWithdrawal
    })

    res.json(result)
  } catch (error: any) {
    console.error('Cancel withdrawal error:', error)
    res.status(400).json({ error: error.message || 'Failed to cancel withdrawal' })
  }
})

export default router
