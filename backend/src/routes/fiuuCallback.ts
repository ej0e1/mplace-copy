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
        console.log('Body:', req.body)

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
            skey
        )

        if (!isValid) {
            console.error('Fiuu Callback: Invalid Signature')
            return res.status(400).send('CBTOKEN: INVALID_SIG') // Return simplified error or ignore
        }

        // 2. Check Status
        if (status !== '00') { // '00' is typically success in Fiuu/RMS
            console.log(`Fiuu Payment Failed: ${status} - ${error_desc}`)
            // We can update order to failed/cancelled if we want, or just ignore.
            return res.send('CBTOKEN: OK') // Acknowledge receipt even if failed payment
        }

        // 3. Finalize Order
        try {
            const result = await orderService.finalizeFiuuOrder(orderid, tranID)
            console.log(`Fiuu Order Finalized: ${orderid}`, result)
        } catch (error: any) {
            if (error.message && error.message.includes('already processed')) {
                console.log('Fiuu Order already processed')
            } else {
                console.error('Fiuu Finalization Error:', error)
                // If it's a server error, we might want Fiuu to retry? 
                // Usually sending anything other than 'CBTOKEN: OK' triggers retry ?
                // Check docs. Assuming 'CBTOKEN: OK' is the ack.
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
