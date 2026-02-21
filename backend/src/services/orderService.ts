import { PrismaClient } from '@prisma/client'
import { assignKeysToOrderItem } from '../utils/keyAssignment'
import { getRequirementFlagsByTiming, normalizeBuyerContact, validateBuyerContactRequirements } from '../utils/buyerContact'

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
        senangpayOrderId,
        senangpayTransactionId,
        buyerContactEmail,
        buyerWhatsapp,
        tx, // Optional transaction client, if already in a transaction
    }: {
        firstName?: string,
        buyerId: string
        items: CreateOrderItemInput[]
        paymentMethod: 'stripe' | 'wallet' | 'toyyibpay' | 'senangpay'
        stripePaymentId?: string
        toyyibpayBillCode?: string
        toyyibpayRefNo?: string
        senangpayOrderId?: string
        senangpayTransactionId?: string
        buyerContactEmail?: string
        buyerWhatsapp?: string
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
            const requirementProducts: Array<{ requireEmail?: boolean; requireWhatsapp?: boolean; requireContactAfterPayment?: boolean }> = []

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
                requirementProducts.push({
                    requireEmail: product.requireEmail,
                    requireWhatsapp: product.requireWhatsapp,
                    requireContactAfterPayment: product.requireContactAfterPayment,
                })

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
            const normalizedContact = normalizeBuyerContact({ buyerContactEmail, buyerWhatsapp })
            const requirementFlags = getRequirementFlagsByTiming(requirementProducts)
            validateBuyerContactRequirements({
                requireEmail: requirementFlags.before.requireEmail,
                requireWhatsapp: requirementFlags.before.requireWhatsapp,
                buyerContactEmail: normalizedContact.buyerContactEmail || undefined,
                buyerWhatsapp: normalizedContact.buyerWhatsapp || undefined,
            })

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
                const eligibleForReview = orderStatus === 'completed'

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
                        senangpayOrderId,
                        senangpayTransactionId,
                        buyerContactEmail: normalizedContact.buyerContactEmail,
                        buyerWhatsapp: normalizedContact.buyerWhatsapp,
                        status: orderStatus,
                        paidAt: (paymentMethod === 'wallet' || paymentMethod === 'stripe') ? new Date() : null,
                        deliveredAt, // Set immediately for AUTO
                        eligibleForReview,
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
                            const referralBonus = (sellerTotal * referralBonusPercent) / 100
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
                                product: {
                                    select: {
                                        id: true,
                                        title: true,
                                        imageUrl: true,
                                        requireEmail: true,
                                        requireWhatsapp: true,
                                        requireContactAfterPayment: true,
                                        contactInstruction: true,
                                    }
                                },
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

    /**
     * Create pending orders (for Payment Gateways like ToyyibPay / SenangPay)
     * Creates the Order records in DB with 'pending' status but does NOT:
     * - Deduct stock
     * - Assign keys
     * - Transfer funds
     */
    async createPendingOrders({
        buyerId,
        items,
        paymentMethod,
        toyyibpayBillCode,
        senangpayOrderId,
        buyerContactEmail,
        buyerWhatsapp,
    }: {
        buyerId: string
        items: CreateOrderItemInput[]
        paymentMethod: 'toyyibpay' | 'senangpay'
        toyyibpayBillCode?: string
        senangpayOrderId?: string
        buyerContactEmail?: string
        buyerWhatsapp?: string
    }) {
        const { prisma } = await import('../utils/prisma')

        return prisma.$transaction(async (tx) => {
            // 1. Validate and Fetch Products
            const productIds = items.map((i) => i.productId)
            const products = await tx.product.findMany({
                where: { id: { in: productIds }, isActive: true },
            })

            const orderItemsData: any[] = []
            const requirementProducts: Array<{ requireEmail?: boolean; requireWhatsapp?: boolean; requireContactAfterPayment?: boolean }> = []

            for (const item of items) {
                const product = products.find((p) => p.id === item.productId)
                if (!product) throw new Error(`Product ${item.productId} not found`)
                if (product.sellerId === buyerId) throw new Error('Cannot buy your own product')

                // Check Stock (Initial check)
                let availableStock = product.stock
                if (product.deliveryType === 'AUTO') {
                    const keyCount = await tx.productKey.count({
                        where: { productId: product.id, status: 'available' },
                    })
                    availableStock = keyCount > 0 ? keyCount : product.stock
                } else {
                    availableStock = product.manualStock
                }

                if (availableStock < item.quantity) {
                    throw new Error(`Insufficient stock for ${product.title}`)
                }
                requirementProducts.push({
                    requireEmail: product.requireEmail,
                    requireWhatsapp: product.requireWhatsapp,
                    requireContactAfterPayment: product.requireContactAfterPayment,
                })

                orderItemsData.push({
                    productId: product.id,
                    quantity: item.quantity,
                    price: product.price,
                    sellerId: product.sellerId,
                    deliveryType: product.deliveryType,
                    warrantyHours: product.warrantyHours,
                    productTitle: product.title,
                })
            }
            const normalizedContact = normalizeBuyerContact({ buyerContactEmail, buyerWhatsapp })
            const requirementFlags = getRequirementFlagsByTiming(requirementProducts)
            validateBuyerContactRequirements({
                requireEmail: requirementFlags.before.requireEmail,
                requireWhatsapp: requirementFlags.before.requireWhatsapp,
                buyerContactEmail: normalizedContact.buyerContactEmail || undefined,
                buyerWhatsapp: normalizedContact.buyerWhatsapp || undefined,
            })

            // 2. Calculate Fees
            const platformConfig = await tx.platformConfig.findFirst()
            const platformFeePercent = platformConfig ? Number(platformConfig.platformFee) : 5

            // 3. Group by Seller
            const sellerGroups = new Map<string, typeof orderItemsData>()
            for (const item of orderItemsData) {
                if (!sellerGroups.has(item.sellerId)) sellerGroups.set(item.sellerId, [])
                sellerGroups.get(item.sellerId)!.push(item)
            }

            const createdOrders = []

            // 4. Create Order per Seller (PENDING status)
            for (const [sellerId, sellerItems] of sellerGroups.entries()) {
                const sellerTotal = sellerItems.reduce(
                    (sum: number, item: any) => sum + Number(item.price) * item.quantity,
                    0
                )
                const sellerPlatformFee = (sellerTotal * platformFeePercent) / 100
                const sellerSellerAmount = sellerTotal - sellerPlatformFee

                const order = await tx.order.create({
                    data: {
                        buyerId,
                        sellerId,
                        totalAmount: sellerTotal,
                        platformFee: sellerPlatformFee,
                        sellerAmount: sellerSellerAmount,
                        paymentMethod,
                        toyyibpayBillCode,
                        senangpayOrderId,
                        buyerContactEmail: normalizedContact.buyerContactEmail,
                        buyerWhatsapp: normalizedContact.buyerWhatsapp,
                        status: 'pending', // Explicitly pending
                        items: {
                            create: sellerItems.map((item: any) => ({
                                productId: item.productId,
                                quantity: item.quantity,
                                price: item.price,
                                warrantyHours: item.warrantyHours,
                            })),
                        },
                    },
                })
                createdOrders.push(order)
            }

            return createdOrders
        })
    },

    /**
     * Finalize pending orders (called after successful payment callback)
     * Handles:
     * - Updating status to 'processing' or 'completed'
     * - Stock deduction & Key assignment
     * - Wallet transfers
     */
    async finalizeOrder(toyyibpayBillCode: string, toyyibpayRefNo: string) {
        const { prisma } = await import('../utils/prisma')

        return prisma.$transaction(async (tx) => {
            // Find all pending orders with this bill code
            const orders = await tx.order.findMany({
                where: {
                    toyyibpayBillCode,
                    status: 'pending' // Only finalize pending orders
                },
                include: { items: { include: { product: true } } }
            })

            if (orders.length === 0) {
                // Determine if they were already processed
                const completedOrders = await tx.order.count({
                    where: { toyyibpayBillCode, status: { in: ['processing', 'completed', 'pending_delivery'] } }
                })
                if (completedOrders > 0) return { alreadyProcessed: true }
                throw new Error(`No pending orders found for bill ${toyyibpayBillCode}`)
            }

            const platformConfig = await tx.platformConfig.findFirst()

            for (const order of orders) {
                let hasManualDelivery = false

                // 1. Process Items (Stock & Keys)
                for (const orderItem of order.items) {
                    const product = orderItem.product

                    if (product.deliveryType === 'MANUAL') {
                        hasManualDelivery = true
                        // Decrement manual stock
                        await tx.product.update({
                            where: { id: product.id },
                            data: {
                                stock: { decrement: orderItem.quantity },
                                manualStock: { decrement: orderItem.quantity }
                            }
                        })
                    } else {
                        // AUTO Delivery - Check keys again
                        const availableKeys = await tx.productKey.count({
                            where: { productId: product.id, status: 'available' }
                        })

                        if (availableKeys >= orderItem.quantity) {
                            // Assign keys
                            await assignKeysToOrderItem(
                                tx, // Use transaction client!
                                product.id,
                                orderItem.quantity,
                                orderItem.id
                            )
                            // Sync stock
                            const remainingKeys = await tx.productKey.count({
                                where: { productId: product.id, status: 'available' }
                            })
                            await tx.product.update({
                                where: { id: product.id },
                                data: { stock: remainingKeys }
                            })
                        } else {
                            // OUT OF STOCK during payment...
                            // In a real app, we might partial fulfill or refund.
                            // For now, we force stock decrement (maybe goes negative) or fail?
                            // Let's just decrement stock to match 'completeOrder' logic fallback
                            await tx.product.update({
                                where: { id: product.id },
                                data: { stock: { decrement: orderItem.quantity } }
                            })
                        }
                    }
                }

                // 2. Determing Final Status
                const finalStatus = hasManualDelivery ? 'pending_delivery' : 'completed'
                const deliveredAt = finalStatus === 'completed' ? new Date() : null
                const eligibleForReview = finalStatus === 'completed'

                // 3. Update Order
                await tx.order.update({
                    where: { id: order.id },
                    data: {
                        status: finalStatus,
                        toyyibpayRefNo,
                        deliveredAt,
                        eligibleForReview
                    }
                })

                // 4. Wallet Transfers (If Completed)
                if (finalStatus === 'completed') {
                    // Credit Seller
                    const sellerWallet = await tx.wallet.findUnique({
                        where: { userId: order.sellerId },
                    })
                    if (sellerWallet) {
                        await tx.wallet.update({
                            where: { userId: order.sellerId },
                            data: { balance: { increment: order.sellerAmount } },
                        })
                        await tx.transaction.create({
                            data: {
                                userId: order.sellerId,
                                walletId: sellerWallet.id,
                                type: 'sale',
                                amount: order.sellerAmount,
                                description: `Sale from order ${order.id}`,
                                orderId: order.id,
                                toyyibpayBillCode
                            },
                        })
                    }

                    // Referral Bonus
                    const buyer = await tx.user.findUnique({
                        where: { id: order.buyerId },
                        select: { referredBy: true },
                    })

                    if (buyer?.referredBy) {
                        const referrerWallet = await tx.wallet.findUnique({ where: { userId: buyer.referredBy } })
                        if (referrerWallet) {
                            const referralBonusPercent = platformConfig ? Number(platformConfig.referralBonus) : 5
                            const referralBonus = (Number(order.totalAmount) * referralBonusPercent) / 100

                            await tx.wallet.update({
                                where: { userId: buyer.referredBy },
                                data: { balance: { increment: referralBonus } },
                            })
                            await tx.transaction.create({
                                data: {
                                    userId: buyer.referredBy,
                                    walletId: referrerWallet.id,
                                    type: 'referral_bonus',
                                    amount: referralBonus,
                                    description: `Referral bonus from order ${order.id}`,
                                    orderId: order.id,
                                },
                            })
                        }
                    }
                }
            }

            return { success: true, count: orders.length }
        }, {
            maxWait: 5000,
            timeout: 60000,
        })
    },

    /**
     * Finalize pending orders for SenangPay callbacks.
     * Idempotent behavior matches finalizeOrder for ToyyibPay.
     */
    async finalizeSenangPayOrder(senangpayOrderId: string, senangpayTransactionId: string) {
        const { prisma } = await import('../utils/prisma')

        return prisma.$transaction(async (tx) => {
            const orders = await tx.order.findMany({
                where: {
                    senangpayOrderId,
                    status: 'pending',
                },
                include: { items: { include: { product: true } } }
            })

            if (orders.length === 0) {
                const completedOrders = await tx.order.count({
                    where: { senangpayOrderId, status: { in: ['processing', 'completed', 'pending_delivery'] } }
                })
                if (completedOrders > 0) return { alreadyProcessed: true }
                throw new Error(`No pending orders found for SenangPay order ${senangpayOrderId}`)
            }

            const platformConfig = await tx.platformConfig.findFirst()
            const paidAt = new Date()

            for (const order of orders) {
                let hasManualDelivery = false

                for (const orderItem of order.items) {
                    const product = orderItem.product

                    if (product.deliveryType === 'MANUAL') {
                        hasManualDelivery = true
                        await tx.product.update({
                            where: { id: product.id },
                            data: {
                                stock: { decrement: orderItem.quantity },
                                manualStock: { decrement: orderItem.quantity }
                            }
                        })
                    } else {
                        const availableKeys = await tx.productKey.count({
                            where: { productId: product.id, status: 'available' }
                        })

                        if (availableKeys >= orderItem.quantity) {
                            await assignKeysToOrderItem(
                                tx,
                                product.id,
                                orderItem.quantity,
                                orderItem.id
                            )
                            const remainingKeys = await tx.productKey.count({
                                where: { productId: product.id, status: 'available' }
                            })
                            await tx.product.update({
                                where: { id: product.id },
                                data: { stock: remainingKeys }
                            })
                        } else {
                            await tx.product.update({
                                where: { id: product.id },
                                data: { stock: { decrement: orderItem.quantity } }
                            })
                        }
                    }
                }

                const finalStatus = hasManualDelivery ? 'pending_delivery' : 'completed'
                const deliveredAt = finalStatus === 'completed' ? paidAt : null
                const eligibleForReview = finalStatus === 'completed'

                await tx.order.update({
                    where: { id: order.id },
                    data: {
                        status: finalStatus,
                        senangpayTransactionId,
                        paidAt,
                        deliveredAt,
                        eligibleForReview
                    }
                })

                if (finalStatus === 'completed') {
                    const sellerWallet = await tx.wallet.findUnique({
                        where: { userId: order.sellerId },
                    })
                    if (sellerWallet) {
                        await tx.wallet.update({
                            where: { userId: order.sellerId },
                            data: { balance: { increment: order.sellerAmount } },
                        })
                        await tx.transaction.create({
                            data: {
                                userId: order.sellerId,
                                walletId: sellerWallet.id,
                                type: 'sale',
                                amount: order.sellerAmount,
                                description: `Sale from order ${order.id}`,
                                orderId: order.id,
                            },
                        })
                    }

                    const buyer = await tx.user.findUnique({
                        where: { id: order.buyerId },
                        select: { referredBy: true },
                    })

                    if (buyer?.referredBy) {
                        const referrerWallet = await tx.wallet.findUnique({ where: { userId: buyer.referredBy } })
                        if (referrerWallet) {
                            const referralBonusPercent = platformConfig ? Number(platformConfig.referralBonus) : 5
                            const referralBonus = (Number(order.totalAmount) * referralBonusPercent) / 100

                            await tx.wallet.update({
                                where: { userId: buyer.referredBy },
                                data: { balance: { increment: referralBonus } },
                            })
                            await tx.transaction.create({
                                data: {
                                    userId: buyer.referredBy,
                                    walletId: referrerWallet.id,
                                    type: 'referral_bonus',
                                    amount: referralBonus,
                                    description: `Referral bonus from order ${order.id}`,
                                    orderId: order.id,
                                },
                            })
                        }
                    }
                }
            }

            return { success: true, count: orders.length }
        }, {
            maxWait: 5000,
            timeout: 60000,
        })
    }
}
