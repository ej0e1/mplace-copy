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
        // Ensure amount is formatted to 2 decimal places strictly
        const formattedAmount = parseFloat(totalAmount).toFixed(2)
        const signature = generateSignature(formattedAmount, fiuuRefNo)

        // 3. Construct Payment Params (Strict Fiuu Naming)
        // detailed fields: https://github.com/RazerMS/RMS-API-Specification
        const paymentParams = {
            merchant_id: process.env.FIUU_MERCHANT_ID,
            orderid: fiuuRefNo,
            amount: formattedAmount,
            bill_name: `Order ${fiuuRefNo}`,
            bill_email: 'buyer@example.com', // In real app, fetch user email
            bill_mobile: '0123456789', // In real app, fetch user mobile
            bill_desc: `Payment for ${createdOrders.length} orders`,
            country: 'MY',
            vcode: signature,
            currency: 'MYR', // Or USD depending on config
            returnurl: `${process.env.FRONTEND_URL}/cart?fiuu=return`,
            callbackurl: `${process.env.FRONTEND_URL}/api/fiuu-callback`
        }

        // Return parameters to frontend to submit via form or redirect
        res.json({
            // Fiuu often uses https://pay.merchant.razer.com/RMS/pay/{MerchantID}/index.php
            // Let's provide the raw params for the frontend to build the form.
            params: paymentParams,
            actionUrl: `https://pay.merchant.razer.com/RMS/pay/${process.env.FIUU_MERCHANT_ID}/index.php` // Production URL with Merchant ID
        })

    } catch (error: any) {
        console.error('Fiuu Initiation Error:', error)
        res.status(500).json({ error: error.message || 'Payment initiation failed' })
    }
})

export default router
