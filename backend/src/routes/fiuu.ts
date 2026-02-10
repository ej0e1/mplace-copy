import express from 'express'
import { orderService } from '../services/orderService'
import { generateSignature } from '../utils/fiuu'
import { prisma } from '../utils/prisma'
import { convertCurrency } from '../utils/exchangeRates'
import { getGatewayCredentials } from '../utils/gatewayCredentials'

const router = express.Router()

// Handle Fiuu Callbacks (Frontend Redirect)
// Fiuu POSTs to this URL when payment is complete.
// We then redirect the user to the frontend.
router.all('/return', (req, res) => {
    console.log('[Fiuu] Return Callback received:', req.method, req.body, req.query)

    // Check status if available (Fiuu sends 'status' param: '00' = success)
    const status = req.body.status || req.query.status
    const isSuccess = status === '00'

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000'
    const redirectUrl = `${frontendUrl}/cart?fiuu=return&status=${status || 'unknown'}`

    console.log('[Fiuu] Redirecting to:', redirectUrl)
    return res.redirect(redirectUrl)
})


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

        // FIUU STRICT SPEC: orderid must be ALPHANUMERIC only (no hyphens, no special chars)
        // Max 32 characters
        const fiuuRefNo = `ORD${Date.now()}${Math.floor(Math.random() * 1000)}`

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

        // Calculate total amount from created orders (this is in USD - base storage currency)
        const totalAmountUSD = createdOrders.reduce(
            (sum, order) => sum + Number(order.totalAmount),
            0
        )

        // Get platform currency from config
        const config = await prisma.platformConfig.findFirst()
        const platformCurrency = config?.defaultCurrency?.toUpperCase() || 'MYR'

        // Convert USD to platform currency (e.g. MYR) for Fiuu
        const totalInPlatformCurrency = await convertCurrency(totalAmountUSD, 'USD', platformCurrency)

        // 2. Generate vcode (Verification Code)
        // FIUU STRICT SPEC: vcode = md5(amount + merchantID + orderid + verifykey)
        // Amount MUST be string with exactly 2 decimal places (e.g. "12.00")
        const formattedAmount = totalInPlatformCurrency.toFixed(2)
        const fiuuCreds = await getGatewayCredentials('fiuu')
        const merchantId = fiuuCreds.merchantId || process.env.FIUU_MERCHANT_ID || ''
        const signature = await generateSignature(formattedAmount, fiuuRefNo)

        // Construct the backend callback URL
        // IMPORTANT: callbackurl MUST point to the backend server, NOT the frontend
        const backendUrl = process.env.BACKEND_URL || process.env.FRONTEND_URL?.replace(':3000', ':5000') || process.env.FRONTEND_URL

        // 3. Construct Payment Params
        // FIUU STRICT NAMING: All parameter names MUST match exact Fiuu field names.
        // Using camelCase (e.g. merchantId, orderId) will cause "payment info format is not correct" error.
        // Reference: Fiuu API Specification for Merchant (Hosted Payment Page)
        const paymentParams: Record<string, string> = {
            merchant_id: merchantId,
            orderid: fiuuRefNo,
            amount: formattedAmount,
            bill_name: `Order ${fiuuRefNo}`,
            bill_email: 'buyer@example.com', // TODO: fetch real buyer email
            bill_mobile: '0123456789',        // TODO: fetch real buyer mobile
            bill_desc: `Payment for ${createdOrders.length} order`,  // Avoid special chars per Fiuu WAF rules
            country: 'MY',
            vcode: signature,
            currency: platformCurrency,
            returnurl: `${backendUrl}/api/fiuu/return`,
            callbackurl: `${backendUrl}/api/fiuu-callback`
        }

        // Debug logging (remove in production)
        console.log('[Fiuu] Payment params:', JSON.stringify(paymentParams, null, 2))
        console.log('[Fiuu] vcode raw input:', `${formattedAmount}${merchantId}${fiuuRefNo}[VERIFY_KEY]`)

        // Return parameters to frontend to submit via hidden POST form
        // IMPORTANT: Fiuu requires HTTP POST via HTML form, NOT GET redirect
        res.json({
            params: paymentParams,
            actionUrl: `https://pay.merchant.razer.com/RMS/pay/${merchantId}/index.php`
        })

    } catch (error: any) {
        console.error('Fiuu Initiation Error:', error)
        res.status(500).json({ error: error.message || 'Payment initiation failed' })
    }
})

export default router
