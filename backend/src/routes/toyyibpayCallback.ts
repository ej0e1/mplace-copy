import express from 'express'
import { orderService } from '../services/orderService'
import { prisma } from '../utils/prisma'

const router = express.Router()

/**
 * ToyyibPay Callback Handler
 * 
 * This endpoint receives POST callbacks from ToyyibPay when a payment is processed.
 * Callback params (POST form data):
 * - refno: Payment reference number
 * - status: Payment status (1=success, 2=pending, 3=fail)
 * - reason: Reason for the status
 * - billcode: The bill code
 * - order_id: External reference number (our externalRef)
 * - amount: Payment amount received
 * - transaction_time: Datetime of transaction
 */

router.post('/', express.urlencoded({ extended: true }), async (req, res) => {
    try {
        const {
            refno,
            status,
            reason,
            billcode,
            order_id,
            amount,
            transaction_time
        } = req.body

        console.log('ToyyibPay callback received:', {
            refno,
            status,
            reason,
            billcode,
            order_id,
            amount,
            transaction_time
        })

        // Explicitly check for success status "1" as per user requirements
        if (status !== '1') {
            console.log(`ToyyibPay callback: Payment not successful. Status: ${status}, Reason: ${reason || 'None'}`)
            return res.status(200).json({ received: true, processed: false, status: 'ignored' })
        }

        // FINALIZE ORDERS IN DATABASE
        // This method is idempotent - if already processed, it returns early
        try {
            const result = await orderService.finalizeOrder(billcode, refno)

            if (result.alreadyProcessed) {
                console.log(`ToyyibPay callback already processed for billcode: ${billcode}`)
                return res.json({ received: true, processed: false, reason: 'already_processed' })
            }

            console.log(`ToyyibPay order finalized successfully. BillCode: ${billcode}, RefNo: ${refno}, Orders: ${result.count}`)

            // Clear the buyer's cart after successful order finalization
            // Find the buyer from one of the orders
            const order = await prisma.order.findFirst({
                where: { toyyibpayBillCode: billcode },
                select: { buyerId: true }
            })

            if (order) {
                const cart = await prisma.cart.findUnique({
                    where: { userId: order.buyerId }
                })
                if (cart) {
                    await prisma.cartItem.deleteMany({
                        where: { cartId: cart.id }
                    })
                    console.log(`Cleared cart for buyer: ${order.buyerId}`)
                }
            }

            res.json({ received: true, processed: true })

        } catch (orderError: any) {
            console.error('Order finalization failed:', orderError)
            // Return 500 so ToyyibPay retries the callback
            res.status(500).json({ error: 'Order processing failed', message: orderError.message })
        }

    } catch (error: any) {
        console.error('ToyyibPay callback error:', error)
        res.status(500).json({ error: error.message || 'Callback processing failed' })
    }
})

export default router
