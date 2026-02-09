import express from 'express'
import multer from 'multer'
import { orderService } from '../services/orderService'
import { prisma } from '../utils/prisma'

const router = express.Router()

// Multer for parsing multipart/form-data (ToyyibPay sends this format)
const upload = multer()

/**
 * ToyyibPay Callback Handler
 * 
 * This endpoint receives POST callbacks from ToyyibPay when a payment is processed.
 * ToyyibPay sends data as multipart/form-data with these fields:
 * - refno: Payment reference number
 * - status: Payment status (1=success, 2=pending, 3=fail)
 * - reason: Reason for the status
 * - billcode: The bill code
 * - order_id: External reference number (our externalRef)
 * - amount: Payment amount received
 * - transaction_time: Datetime of transaction
 */

router.post('/', upload.none(), async (req, res) => {
    try {
        console.log('--- ToyyibPay Callback Received ---')
        console.log('Content-Type:', req.headers['content-type'])
        console.log('Body:', req.body)
        console.log('-----------------------------------')

        const {
            refno,
            status,
            reason,
            billcode,
            order_id,
            amount,
            transaction_time
        } = req.body

        console.log('Parsed fields:', { refno, status, billcode, order_id })

        // Only process successful payments (status === '1')
        if (status !== '1') {
            console.log(`ToyyibPay: Payment not successful. Status: ${status}, Reason: ${reason || 'None'}`)
            return res.status(200).json({ received: true, processed: false, status: 'ignored' })
        }

        if (!billcode) {
            console.error('ToyyibPay: Missing billcode in callback')
            return res.status(400).json({ error: 'Missing billcode' })
        }

        // FINALIZE ORDERS IN DATABASE
        // This method is idempotent - if already processed, it returns early
        try {
            const result = await orderService.finalizeOrder(String(billcode), String(refno || ''))

            if (result.alreadyProcessed) {
                console.log(`ToyyibPay: Already processed for billcode: ${billcode}`)
                return res.status(200).json({ received: true, processed: false, reason: 'already_processed' })
            }

            console.log(`ToyyibPay: Order finalized! BillCode: ${billcode}, RefNo: ${refno}, Orders: ${result.count}`)

            // Clear the buyer's cart after successful order finalization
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

            res.status(200).json({ received: true, processed: true })

        } catch (orderError: any) {
            console.error('ToyyibPay: Order finalization failed:', orderError.message)
            // Return 500 so ToyyibPay retries the callback
            res.status(500).json({ error: 'Order processing failed', message: orderError.message })
        }

    } catch (error: any) {
        console.error('ToyyibPay callback error:', error)
        res.status(500).json({ error: error.message || 'Callback processing failed' })
    }
})

export default router
