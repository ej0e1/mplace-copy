import express from 'express'
import { verifyFiuuCallbackSignature } from '../utils/fiuu'
import { orderService } from '../services/orderService'

const router = express.Router()

// Fiuu sends data as x-www-form-urlencoded
router.use(express.urlencoded({ extended: true }))

/**
 * Fiuu IPN Callback
 * POST /api/fiuu-callback
 * 
 * IMPORTANT:
 * - ALWAYS return HTTP 200 (Fiuu retries on non-200)
 * - Do NOT redirect
 * - Must be idempotent (ignore duplicate callbacks)
 */
router.post('/', async (req, res) => {
    try {
        console.log('--- Fiuu Callback Received ---')
        console.log('Body:', JSON.stringify(req.body, null, 2))

        const {
            tranID,
            orderid,
            status,
            domain,
            amount,
            currency,
            appcode,
            paydate,
            skey,
            error_code,
            error_desc,
            channel,
            nbcb
        } = req.body

        // 1. Verify Signature using official Fiuu formula:
        //    MD5(tranID + orderid + status + domain + amount + currency + [nbcb] + KEY)
        let isValid = await verifyFiuuCallbackSignature({
            tranID,
            orderid,
            status,
            domain,
            amount,
            currency,
            skey,
            nbcb
        })

        // FALLBACK: If signature fails but status is '00' (Success), verify via API (Re-Query)
        // This handles cases where Secret Key logic is mismatched for specific channels (e.g. DuitNow QR)
        if (!isValid && status === '00') {
            console.warn(`[Fiuu Callback] Signature Verification FAILED. Attempting Re-Query Fallback...`)
            try {
                const { verifyFiuuRequery } = require('../utils/fiuu') // Dynamic import to avoid circular dep if any
                // Verify directly with Fiuu API using Verify Key (Trusted)
                const isVerifiedOnServer = await verifyFiuuRequery(tranID, amount, domain)

                if (isVerifiedOnServer) {
                    console.log(`[Fiuu Callback] Re-Query Verified Successfully! Treating as VALID.`)
                    isValid = true
                } else {
                    console.error(`[Fiuu Callback] Re-Query FAILED. Rejection confirmed.`)
                }
            } catch (err) {
                console.error(`[Fiuu Callback] Re-Query Error:`, err)
            }
        }

        if (!isValid) {
            console.error('[Fiuu Callback] Invalid Signature - rejecting')
            // Still return 200 to prevent Fiuu from retrying
            return res.status(200).send('CBTOKEN: INVALID_SIG')
        }

        console.log(`[Fiuu Callback] Signature VALID. Status: ${status}`)

        // 2. Check Status - '00' = success
        if (status !== '00') {
            console.log(`[Fiuu Callback] Payment not successful: status=${status}, error=${error_desc}`)
            // TODO: Optionally mark order as failed here
            return res.status(200).send('CBTOKEN: OK')
        }

        // 3. Finalize Order (idempotent - handles duplicates)
        try {
            console.log(`[Fiuu Callback] Finalizing order: ${orderid}, tranID: ${tranID}`)
            const result = await orderService.finalizeFiuuOrder(orderid, tranID)
            console.log(`[Fiuu Callback] Order finalized successfully:`, result)
        } catch (error: any) {
            if (error.message && error.message.includes('already processed')) {
                console.log(`[Fiuu Callback] Order ${orderid} already processed (idempotent)`)
            } else {
                console.error('[Fiuu Callback] Finalization error:', error)
            }
        }

        // 4. Always acknowledge
        return res.status(200).send('CBTOKEN: OK')

    } catch (error: any) {
        console.error('[Fiuu Callback] Unexpected error:', error)
        // Still return 200 to prevent Fiuu from retrying
        return res.status(200).send('CBTOKEN: ERROR')
    }
})

export default router
