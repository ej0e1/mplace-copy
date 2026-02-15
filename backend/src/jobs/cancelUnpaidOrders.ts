import { randomUUID } from 'crypto'
import { prisma } from '../utils/prisma'

const PAYMENT_TIMEOUT_MS = 2 * 60 * 60 * 1000
const JOB_INTERVAL_MS = 5 * 60 * 1000
const BATCH_SIZE = 100

let isRunning = false
let timer: NodeJS.Timeout | null = null

async function cancelSingleExpiredOrder(orderId: string, cutoff: Date): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                deliveryType: true,
              },
            },
          },
        },
      },
    })

    if (!order) return false
    if (order.status !== 'pending') return false
    if (order.paymentMethod === 'wallet') return false
    if (order.createdAt > cutoff) return false

    const cancelledAt = new Date()

    // Guard against race conditions with payment callbacks.
    const updateResult = await tx.order.updateMany({
      where: {
        id: order.id,
        status: 'pending',
      },
      data: {
        status: 'cancelled',
        cancelReason: 'payment_timeout',
        cancelledAt,
      },
    })

    if (updateResult.count === 0) return false

    // Restore product stock for all items in the cancelled order.
    for (const item of order.items) {
      if (item.product.deliveryType === 'MANUAL') {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
            manualStock: { increment: item.quantity },
          },
        })
        continue
      }

      await tx.product.update({
        where: { id: item.productId },
        data: {
          stock: { increment: item.quantity },
        },
      })
    }

    const shortOrderId = order.id.slice(0, 8).toUpperCase()
    await tx.notification.create({
      data: {
        id: randomUUID(),
        userId: order.sellerId,
        orderId: order.id,
        type: 'order_cancelled',
        title: 'Order Cancelled',
        message: `Order #${shortOrderId} was cancelled due to payment timeout.`,
        isRead: false,
      },
    })

    return true
  })
}

export async function cancelExpiredUnpaidOrders(): Promise<void> {
  if (isRunning) return
  isRunning = true

  try {
    const cutoff = new Date(Date.now() - PAYMENT_TIMEOUT_MS)
    const candidates = await prisma.order.findMany({
      where: {
        status: 'pending',
        paymentMethod: {
          not: 'wallet',
        },
        createdAt: {
          lte: cutoff,
        },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: BATCH_SIZE,
    })

    if (candidates.length === 0) return

    let cancelledCount = 0
    for (const candidate of candidates) {
      try {
        const cancelled = await cancelSingleExpiredOrder(candidate.id, cutoff)
        if (cancelled) cancelledCount += 1
      } catch (error) {
        console.error('[cancel-unpaid-orders] Failed to cancel order:', candidate.id, error)
      }
    }

    if (cancelledCount > 0) {
      console.log(`[cancel-unpaid-orders] Cancelled ${cancelledCount} unpaid order(s).`)
    }
  } finally {
    isRunning = false
  }
}

export function startUnpaidOrderCancellationJob(): void {
  if (timer) return

  setImmediate(() => {
    void cancelExpiredUnpaidOrders()
  })

  timer = setInterval(() => {
    void cancelExpiredUnpaidOrders()
  }, JOB_INTERVAL_MS)
}
