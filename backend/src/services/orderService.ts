import { PrismaClient } from '@prisma/client'
import { assignKeysToOrderItem } from '../utils/keyAssignment'

// Shared type for order items input
export interface CreateOrderItemInput {
    productId: string
    quantity: number
    price?: number // Optional, usually fetched from DB to ensure security
}

export const orderService = {
    /**
     * Complete an order (create, process keys, handle wallet transfers)
     * This is the source of truth for ALL order completion (Stripe, Wallet, Crypto, etc.)
     */
    async completeOrder({
        firstName,
        buyerId,
        items,
        paymentMethod,
        stripePaymentId,
        toyyibpayBillCode,
        toyyibpayRefNo,
        tx, // Optional transaction client, if already in a transaction
    }: {
        firstName?: string,
        buyerId: string
        items: CreateOrderItemInput[]
        paymentMethod: 'stripe' | 'wallet' | 'toyyibpay'
        stripePaymentId?: string
        toyyibpayBillCode?: string
        toyyibpayRefNo?: string
        tx?: any // PrismaTransactionClient
    }) {
        // Helper to run in provided transaction or new one
        const runInTransaction = async (callback: (prisma: any) => Promise<any>) => {
            if (tx) return callback(tx)
            // @ts-ignore - Dynamic import to avoid circular dependency issues if any, or just standard import
            const { prisma } = await import('../utils/prisma')
            return prisma.$transaction(callback, {
                maxWait: 5000,
                timeout: 20000,
            })
        }

        return runInTransaction(async (prisma) => {
            // 1. Validate and Fetch Products
            const productIds = items.map((i) => i.productId)
            const products = await prisma.product.findMany({
                where: { id: { in: productIds }, isActive: true },
            })

            const orderItemsData: any[] = []
            let totalAmount = 0

            for (const item of items) {
                const product = products.find((p: any) => p.id === item.productId)
                if (!product) throw new Error(`Product ${item.productId} not found`)

                if (product.sellerId === buyerId) throw new Error('Cannot buy your own product')

                // Check Stock / Key Availability
                let availableStock = product.stock
                if (product.deliveryType === 'AUTO') {
                    const keyCount = await prisma.productKey.count({
                        where: { productId: product.id, status: 'available' },
                    })
                    // For AUTO, we prioritize key count, but fallback to stock if key system not used
                    availableStock = keyCount > 0 ? keyCount : product.stock
                } else {
                    // For MANUAL, we only use manualStock
                    availableStock = product.manualStock
                }

                if (availableStock < item.quantity) {
                    throw new Error(`Insufficient stock for ${product.title}`)
                }

                const price = Number(product.price)
                const itemTotal = price * item.quantity
                totalAmount += itemTotal

                orderItemsData.push({
                    productId: product.id,
                    quantity: item.quantity,
                    price: product.price,
                    sellerId: product.sellerId,
                    deliveryType: product.deliveryType, // Important for logic
                    warrantyHours: product.warrantyHours,
                    productTitle: product.title, // For error msgs or logging
                })
            }

            // 2. Calculate Fees
            const platformConfig = await prisma.platformConfig.findFirst()
            const platformFeePercent = platformConfig ? Number(platformConfig.platformFee) : 5

            // 3. Group by Seller
            const sellerGroups = new Map<string, typeof orderItemsData>()
            for (const item of orderItemsData) {
                if (!sellerGroups.has(item.sellerId)) sellerGroups.set(item.sellerId, [])
                sellerGroups.get(item.sellerId)!.push(item)
            }

            const createdOrders = []

            // 4. Create Order per Seller
            for (const [sellerId, sellerItems] of sellerGroups.entries()) {
                const sellerTotal = sellerItems.reduce(
                    (sum: number, item: any) => sum + Number(item.price) * item.quantity,
                    0
                )
                const sellerPlatformFee = (sellerTotal * platformFeePercent) / 100
                const sellerSellerAmount = sellerTotal - sellerPlatformFee

                // ---------------------------------------------------------
                // CORE DELIVERY LOGIC (Source of Truth)
                // ---------------------------------------------------------
                // If ANY item is MANUAL -> Order is 'pending_delivery'
                // If ALL items are AUTO -> Order is 'completed'
                // ---------------------------------------------------------
                const hasManualDelivery = sellerItems.some((item: any) => item.deliveryType === 'MANUAL')
                const orderStatus = hasManualDelivery ? 'pending_delivery' : 'completed'

                // DeliveredAt matches status
                const deliveredAt = orderStatus === 'completed' ? new Date() : null

                const order = await prisma.order.create({
                    data: {
                        buyerId,
                        sellerId,
                        totalAmount: sellerTotal,
                        platformFee: sellerPlatformFee,
                        sellerAmount: sellerSellerAmount,
                        paymentMethod,
                        stripePaymentId,
                        toyyibpayBillCode,
                        toyyibpayRefNo,
                        status: orderStatus,
                        deliveredAt, // Set immediately for AUTO
                        items: {
                            create: sellerItems.map((item: any) => ({
                                productId: item.productId,
                                quantity: item.quantity,
                                price: item.price,
                                warrantyHours: item.warrantyHours,
                            })),
                        },
                    },
                    include: {
                        items: { include: { product: true } },
                    },
                })

                // 5. Handle Key Assignment & Stock (AUTO Only)
                for (const orderItem of order.items) {
                    const product = orderItem.product

                    if (product.deliveryType === 'MANUAL') {
                        // Just decrement stock and manualStock
                        await prisma.product.update({
                            where: { id: product.id },
                            data: {
                                stock: { decrement: orderItem.quantity },
                                manualStock: { decrement: orderItem.quantity }
                            },
                        })
                        continue
                    }

                    // AUTO Delivery Logic
                    const hasKeys = await prisma.productKey.count({
                        where: { productId: product.id, status: 'available' },
                    }) > 0

                    if (hasKeys) {
                        try {
                            // Assign keys
                            await assignKeysToOrderItem(
                                prisma,
                                product.id,
                                orderItem.quantity,
                                orderItem.id
                            )
                            // Sync stock with key count
                            const availableKeysCount = await prisma.productKey.count({
                                where: { productId: product.id, status: 'available' },
                            })
                            await prisma.product.update({
                                where: { id: product.id },
                                data: { stock: availableKeysCount },
                            })
                        } catch (err: any) {
                            throw new Error(`Key assignment failed: ${err.message}`)
                        }
                    } else {
                        // No keys, just decrement stock (e.g. account/file if implemented differently or empty auto)
                        await prisma.product.update({
                            where: { id: product.id },
                            data: { stock: { decrement: orderItem.quantity } },
                        })
                    }
                }

                // 6. Handle Wallet Transfers (If COMPLETED)
                // Only credit seller if order is completed (AUTO)
                // Manual orders wait for seller to explicitly deliver.
                if (orderStatus === 'completed') {
                    const sellerWallet = await prisma.wallet.findUnique({
                        where: { userId: sellerId },
                    })
                    if (sellerWallet) {
                        await prisma.wallet.update({
                            where: { userId: sellerId },
                            data: { balance: { increment: sellerSellerAmount } },
                        })
                        await prisma.transaction.create({
                            data: {
                                userId: sellerId,
                                walletId: sellerWallet.id,
                                type: 'sale',
                                amount: sellerSellerAmount,
                                description: `Sale from order`,
                                orderId: order.id,
                            },
                        })
                    }

                    // Handle Referral Bonus (Only on completion? or always? Usually on sale completion)
                    // For simplicity and to prevent fraud on pending orders, logic implies generally on sale.
                    // But if we credit seller, we should credit referrer. 
                    // NOTE: Similar logic needed for Manual delivery route then? 
                    // Currently manual delivery route credits seller but doesn't explicitly credit referrer in `seller.ts`.
                    // That might be a separate missing feature in `seller.ts`, but for AUTO it goes here.

                    const buyer = await prisma.user.findUnique({
                        where: { id: buyerId },
                        select: { referredBy: true },
                    })

                    if (buyer?.referredBy) {
                        const referrerWallet = await prisma.wallet.findUnique({ where: { userId: buyer.referredBy } })
                        if (referrerWallet) {
                            const referralBonusPercent = platformConfig ? Number(platformConfig.referralBonus) : 5
                            const referralBonus = (sellerSellerAmount * referralBonusPercent) / 100
                            await prisma.wallet.update({
                                where: { userId: buyer.referredBy },
                                data: { balance: { increment: referralBonus } },
                            })
                            await prisma.transaction.create({
                                data: {
                                    userId: buyer.referredBy,
                                    walletId: referrerWallet.id,
                                    type: 'referral_bonus',
                                    amount: referralBonus,
                                    description: `Referral bonus`,
                                    orderId: order.id,
                                },
                            })
                        }
                    }
                }

                // Return order with details needed for response
                const fullOrder = await prisma.order.findUnique({
                    where: { id: order.id },
                    include: {
                        items: {
                            include: {
                                product: { select: { id: true, title: true, imageUrl: true } },
                                keys: { select: { keyValue: true, soldAt: true } },
                            },
                        },
                    },
                })
                createdOrders.push(fullOrder)
            }

            return createdOrders
        })
    },
}
