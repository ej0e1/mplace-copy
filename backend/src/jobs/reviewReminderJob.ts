import { randomUUID } from 'crypto'
import { prisma } from '../utils/prisma'
import { sendEmail } from '../utils/mailer'

const REVIEW_REMINDER_DELAY_MS = 3 * 24 * 60 * 60 * 1000
const JOB_INTERVAL_MS = 6 * 60 * 60 * 1000
const BATCH_SIZE = 100
const MAX_REMINDERS_PER_ORDER = 2

let isRunning = false
let timer: NodeJS.Timeout | null = null

function canSendReminderEmail(): boolean {
  return Boolean(
    process.env.MAIL_HOST &&
    process.env.MAIL_PORT &&
    process.env.MAIL_USER &&
    process.env.MAIL_PASS &&
    process.env.MAIL_FROM
  )
}

async function processSingleOrderReminder(orderId: string, cutoff: Date): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          select: {
            productId: true,
          },
        },
        buyer: {
          select: {
            firstName: true,
            email: true,
          },
        },
      },
    })

    if (!order) return false
    if (order.status !== 'completed') return false
    if (!order.eligibleForReview) return false
    if (order.reviewReminderCount >= MAX_REMINDERS_PER_ORDER) return false
    if (!order.deliveredAt || order.deliveredAt > cutoff) return false
    if (order.lastReviewReminderAt && order.lastReviewReminderAt > cutoff) return false
    if (order.items.length === 0) return false

    const reviews = await tx.productReview.findMany({
      where: {
        orderId: order.id,
        buyerId: order.buyerId,
      },
      select: { productId: true },
    })
    const reviewedProductIds = new Set(reviews.map((r) => r.productId))
    const hasUnreviewedItem = order.items.some((item) => !reviewedProductIds.has(item.productId))
    if (!hasUnreviewedItem) {
      await tx.order.update({
        where: { id: order.id },
        data: { eligibleForReview: false },
      })
      return false
    }

    const now = new Date()
    const updateResult = await tx.order.updateMany({
      where: {
        id: order.id,
        status: 'completed',
        eligibleForReview: true,
        reviewReminderCount: {
          lt: MAX_REMINDERS_PER_ORDER,
        },
      },
      data: {
        reviewReminderCount: { increment: 1 },
        lastReviewReminderAt: now,
      },
    })

    if (updateResult.count === 0) return false

    const shortOrderId = order.id.slice(0, 8).toUpperCase()
    await tx.notification.create({
      data: {
        id: randomUUID(),
        userId: order.buyerId,
        orderId: order.id,
        type: 'review_reminder',
        title: 'Review Reminder',
        message: `Order #${shortOrderId} is ready for review. Please rate your purchase.`,
        isRead: false,
      },
    })

    return true
  })
}

export async function runReviewReminderJob(): Promise<void> {
  if (isRunning) return
  isRunning = true

  try {
    const cutoff = new Date(Date.now() - REVIEW_REMINDER_DELAY_MS)
    const candidates = await prisma.order.findMany({
      where: {
        status: 'completed',
        eligibleForReview: true,
        reviewReminderCount: {
          lt: MAX_REMINDERS_PER_ORDER,
        },
        deliveredAt: {
          lte: cutoff,
        },
        OR: [
          { lastReviewReminderAt: null },
          { lastReviewReminderAt: { lte: cutoff } },
        ],
      },
      select: {
        id: true,
        buyer: {
          select: {
            firstName: true,
            email: true,
          },
        },
      },
      orderBy: { deliveredAt: 'asc' },
      take: BATCH_SIZE,
    })

    if (candidates.length === 0) return

    let sentCount = 0
    for (const candidate of candidates) {
      try {
        const sent = await processSingleOrderReminder(candidate.id, cutoff)
        if (!sent) continue

        sentCount += 1

        if (canSendReminderEmail()) {
          try {
            const shortOrderId = candidate.id.slice(0, 8).toUpperCase()
            await sendEmail(
              candidate.buyer.email,
              'Reminder: Please review your order',
              `Order #${shortOrderId} is ready for review. Please rate your purchase.`,
              `<p>Order <strong>#${shortOrderId}</strong> is ready for review.</p><p>Please rate your purchase in your dashboard.</p>`
            )
          } catch (emailError) {
            console.error('[review-reminder-job] Email send failed:', candidate.id, emailError)
          }
        }
      } catch (error) {
        console.error('[review-reminder-job] Failed to process order reminder:', candidate.id, error)
      }
    }

    if (sentCount > 0) {
      console.log(`[review-reminder-job] Sent ${sentCount} review reminder(s).`)
    }
  } finally {
    isRunning = false
  }
}

export function startReviewReminderJob(): void {
  if (timer) return

  setImmediate(() => {
    void runReviewReminderJob()
  })

  timer = setInterval(() => {
    void runReviewReminderJob()
  }, JOB_INTERVAL_MS)
}

