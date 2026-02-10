import express from 'express'
import { orderService } from '../services/orderService'
import { generateSignature } from '../utils/fiuu'
import { prisma } from '../utils/prisma'

const router = express.Router()

/**
 * Initiate Fiuu Payment
 * POST /api/fiuu/initiate
 * Body: { items: [], buyerId: "..." } or relies on stored cart/session if implemented
 * 
 * For simplicity and consistent with other routes:
 * Receives items, buyerId.
 */
router.post('/initiate', async (req, res) => {
    try {
        const { items, buyerId } = req.body

        if (!items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'No items provided' })
        }
        if (!buyerId) {
            return res.status(400).json({ error: 'Buyer ID required' })
        }

        // 1. Create Pending Orders
        // We generate a unique Ref No for this transaction
        const fiuuRefNo = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`

        // Fiuu requires a float/double amount.
        // We need to calculate total amount first from the items to generate signature.
        // orderService.createPendingOrders calculates it internally, but we need it for signature.
        // Let's modify createPendingOrders to return total amount or calculate it here first.

        // Alternatively, createPendingOrders returns the created orders. We can sum them up.
        const createdOrders = await orderService.createPendingOrders({
            buyerId,
            items,
            paymentMethod: 'fiuu',
            fiuuRefNo
        })

        if (!createdOrders || createdOrders.length === 0) {
            return res.status(500).json({ error: 'Failed to create pending orders' })
        }

        // Calculate total amount from created orders
        const totalAmount = createdOrders.reduce(
            (sum, order) => sum + Number(order.totalAmount),
            0
        ).toFixed(2)

        // 2. Generate Signature
        const signature = generateSignature(totalAmount, fiuuRefNo)

        // 3. Construct Payment Params
        const paymentParams = {
            merchantId: process.env.FIUU_MERCHANT_ID,
            amount: totalAmount,
            orderId: fiuuRefNo,
            billName: `Order ${fiuuRefNo}`,
            billEmail: 'buyer@example.com', // In real app, fetch user email
            billMobile: '0123456789', // In real app, fetch user mobile
            billDesc: `Payment for ${createdOrders.length} orders`,
            country: 'MY',
            vcode: signature,
            currency: 'MYR', // Or USD depending on config
            returnurl: `${process.env.FRONTEND_URL}/cart?fiuu=return`,
            callbackurl: `${process.env.FRONTEND_URL}/api/fiuu-callback` // Note: backend URL via proxy or direct
        }

        // Return parameters to frontend to submit via form or redirect
        res.json({
            paymentUrl: 'https://sandbox.merchant.razer.com/RMS/pay/YOUR_MERCHANT_ID/index.php', // Check specific URL
            // Actually, usually we POST to a URL. 
            // Fiuu often uses https://pay.merchant.razer.com/RMS/pay/{MerchantID}/ or similar.
            // Let's provide the raw params for the frontend to build the form.
            params: paymentParams,
            actionUrl: 'https://sandbox.merchant.razer.com/RMS/pay/index.php' // Sandbox URL
        })

    } catch (error: any) {
        console.error('Fiuu Initiation Error:', error)
        res.status(500).json({ error: error.message || 'Payment initiation failed' })
    }
})

export default router
