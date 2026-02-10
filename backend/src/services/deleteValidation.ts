import { PrismaClient } from '../generated/client'

export interface DeleteValidationResult {
    canDelete: boolean
    reasons: string[]
    errorCode?: string
}

export const deleteValidationService = {
    /**
     * Validates if a product can be safely deleted
     * Checks for active orders, open disputes, and pending deliveries
     */
    async validateProductDeletion(
        prisma: PrismaClient,
        productId: string
    ): Promise<DeleteValidationResult> {
        const reasons: string[] = []

        // Check for active orders (not completed or cancelled)
        const activeOrders = await prisma.order.count({
            where: {
                items: {
                    some: {
                        productId,
                    },
                },
                status: {
                    in: ['pending', 'processing', 'pending_delivery'],
                },
            },
        })

        if (activeOrders > 0) {
            reasons.push('This listing has active orders that are still being processed')
        }

        // Check for open disputes
        const openDisputes = await prisma.dispute.count({
            where: {
                order: {
                    items: {
                        some: {
                            productId,
                        },
                    },
                },
                status: {
                    in: ['open', 'seller_responded', 'awaiting_buyer_confirmation', 'escalated'],
                },
            },
        })

        if (openDisputes > 0) {
            reasons.push('This listing has an active dispute that must be resolved first')
        }

        // Check for pending manual deliveries specifically
        const pendingManualDeliveries = await prisma.order.count({
            where: {
                items: {
                    some: {
                        productId,
                    },
                },
                status: 'pending_delivery',
            },
        })

        if (pendingManualDeliveries > 0) {
            reasons.push('There are pending manual deliveries for this listing')
        }

        const canDelete = reasons.length === 0

        return {
            canDelete,
            reasons,
            errorCode: canDelete ? undefined : 'CANNOT_DELETE_LISTING',
        }
    },
}
