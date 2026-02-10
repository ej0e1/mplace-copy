import express from 'express'
import { verifySignature } from '../utils/fiuu'
import { orderService } from '../services/orderService'

const router = express.Router()

// Fiuu sends data as x-www-form-urlencoded usually.
router.use(express.urlencoded({ extended: true }))

/**
 * Fiuu IPN Callback
 * POST /api/fiuu/callback
 */
router.post('/', async (req, res) => {
    try {
        console.log('--- Fiuu Callback Received ---')
        console.log('Headers:', JSON.stringify(req.headers, null, 2))
        console.log('Body:', JSON.stringify(req.body, null, 2))
        console.log('Query:', JSON.stringify(req.query, null, 2))

        const {
            tranID,
            orderid,
            status,
            domain,
            amount,
            currency,
            appcode,
            paydate,
            skey, // The signature key from Fiuu
            error_code,
            error_desc,
            channel
        } = req.body

        // 1. Verify Signature
        const isValid = verifySignature(
            tranID,
            orderid,
            status,
            amount,
            skey,
            currency
        )

        console.log(`Fiuu Signature Verification: ${isValid ? 'VALID' : 'INVALID'}`)
        console.log(`Signature inputs: tranID=${tranID}, orderid=${orderid}, status=${status}, amount=${amount}, skey=${skey}`)

        if (!isValid) {
            console.error('Fiuu Callback: Invalid Signature')
            return res.status(400).send('CBTOKEN: INVALID_SIG')
        }

        // 2. Check Status
        if (status !== '00') {
            console.log(`Fiuu Payment Failed: ${status} - ${error_desc}`)
            return res.send('CBTOKEN: OK')
        }

        // 3. Finalize Order
        try {
            console.log(`Attempting to finalize order: ${orderid}`)
            const result = await orderService.finalizeFiuuOrder(orderid, tranID)
            console.log(`Fiuu Order Finalized: ${orderid}`, result)
        } catch (error: any) {
            console.error('Fiuu Finalization Error:', error)
            if (error.message && error.message.includes('already processed')) {
                console.log('Fiuu Order already processed')
            }
        }

        // 4. Acknowledge
        res.send('CBTOKEN: OK')

    } catch (error: any) {
        console.error('Fiuu Callback Unexpected Error:', error)
        res.status(500).send('Error')
    }
})

export default router
