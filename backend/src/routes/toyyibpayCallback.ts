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

router.post('/', express.urlencoded({ extended: true }), express.json(), async (req, res) => {
    try {
        console.log('--- ToyyibPay Callback Diagnostic ---')
        console.log('Headers:', req.headers['content-type'])
        console.log('Query:', req.query)
        console.log('Body Keys:', Object.keys(req.body))
        console.log('Body Raw:', JSON.stringify(req.body))
        console.log('------------------------------------')

        const {
            refno,
            status,
            reason,
            billcode,
            order_id,
            amount,
            transaction_time
        } = req.body

        // Robust check for fields (try query fallback just in case)
        const finalStatus = status || req.query.status
        const finalBillCode = billcode || req.query.billcode || req.query.billCode
        const finalRefNo = refno || req.query.refno || req.query.refNo

        console.log('Parsed Callback Data:', {
            refno: finalRefNo,
            status: finalStatus,
            billcode: finalBillCode,
            order_id
        })

        // Only process successful payments
        if (finalStatus !== '1') {
            console.log(`ToyyibPay callback: Payment not successful. Status: ${finalStatus}, Reason: ${reason || 'None'}`)
            return res.status(200).json({ received: true, processed: false, status: 'ignored' })
        }

        if (!finalBillCode) {
            console.error('ToyyibPay callback: Missing billcode')
            return res.status(400).json({ error: 'Missing billcode' })
        }

        // Use the successful final values for order finalization
        try {
            const result = await orderService.finalizeOrder(String(finalBillCode), String(finalRefNo || ''))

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
