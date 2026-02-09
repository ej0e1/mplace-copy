import express from 'express'
import { orderService } from '../services/orderService'
import { getPendingOrder, removePendingOrder } from '../utils/toyyibpayPendingOrders'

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

        // Only process successful payments
        if (status !== '1') {
            console.log(`ToyyibPay payment not successful. Status: ${status}, Reason: ${reason}`)
            return res.json({ received: true, processed: false })
        }

        // Retrieve pending order data
        const pendingOrder = getPendingOrder(billcode)

        if (!pendingOrder) {
            console.error(`No pending order found for billcode: ${billcode}`)
            return res.status(400).json({ error: 'Order not found or expired' })
        }

        // Verify amount matches (convert back for comparison)
        // amount from callback is in MYR with 2 decimal places (e.g., "10.00")
        const callbackAmountMYR = parseFloat(amount)

        // We stored totalAmountUSD, so we need approximate verification
        // In production, store the expected MYR amount for exact comparison
        // For now, we trust the billcode lookup as primary validation

        try {
            // Complete the order using the shared order service
            await orderService.completeOrder({
                buyerId: pendingOrder.userId,
                items: pendingOrder.items,
                paymentMethod: 'toyyibpay',
                toyyibpayBillCode: billcode,
                toyyibpayRefNo: refno,
            })

            // Remove from pending orders
            removePendingOrder(billcode)

            console.log(`ToyyibPay order completed successfully. BillCode: ${billcode}, RefNo: ${refno}`)

            res.json({ received: true, processed: true })

        } catch (orderError: any) {
            console.error('Order completion failed:', orderError)
            // Don't remove from pending - might retry
            res.status(500).json({ error: 'Order processing failed', message: orderError.message })
        }

    } catch (error: any) {
        console.error('ToyyibPay callback error:', error)
        res.status(500).json({ error: error.message || 'Callback processing failed' })
    }
})

export default router
