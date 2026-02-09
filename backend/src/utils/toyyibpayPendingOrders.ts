/**
 * ToyyibPay Pending Orders Storage
 * 
 * Temporary storage for orders between bill creation and callback.
 * For production at scale, consider using Redis or a database table.
 */

export interface PendingOrderData {
    userId: string
    items: {
        productId: string
        quantity: number
        price?: number
    }[]
    totalAmountUSD: number
    billCode: string
    createdAt: Date
}

// In-memory storage for pending orders
const pendingOrders = new Map<string, PendingOrderData>()

// Cleanup interval: remove orders older than 24 hours
const EXPIRY_MS = 24 * 60 * 60 * 1000

export function storePendingOrder(billCode: string, data: Omit<PendingOrderData, 'billCode' | 'createdAt'>): void {
    pendingOrders.set(billCode, {
        ...data,
        billCode,
        createdAt: new Date()
    })
}

export function getPendingOrder(billCode: string): PendingOrderData | undefined {
    const order = pendingOrders.get(billCode)
    if (order) {
        // Check if expired
        const age = Date.now() - order.createdAt.getTime()
        if (age > EXPIRY_MS) {
            pendingOrders.delete(billCode)
            return undefined
        }
    }
    return order
}

export function removePendingOrder(billCode: string): boolean {
    return pendingOrders.delete(billCode)
}

// Periodic cleanup of expired orders
setInterval(() => {
    const now = Date.now()
    for (const [billCode, order] of pendingOrders.entries()) {
        if (now - order.createdAt.getTime() > EXPIRY_MS) {
            pendingOrders.delete(billCode)
        }
    }
}, 60 * 60 * 1000) // Run every hour
