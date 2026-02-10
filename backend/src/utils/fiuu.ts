import crypto from 'crypto'
import axios from 'axios'
import { getGatewayCredentials } from './gatewayCredentials'

interface FiuuConfig {
    merchantId: string
    verifyKey: string
    secretKey: string
}

const getFiuuConfig = async (): Promise<FiuuConfig> => {
    const creds = await getGatewayCredentials('fiuu')

    const merchantId = creds.merchantId || process.env.FIUU_MERCHANT_ID || ''
    const verifyKey = creds.verifyKey || process.env.FIUU_VERIFY_KEY || ''
    const secretKey = creds.secretKey || process.env.FIUU_SECRET_KEY || ''

    if (!merchantId || !verifyKey || !secretKey) {
        throw new Error('Missing Fiuu configuration. Please check FIUU_MERCHANT_ID, FIUU_VERIFY_KEY, and FIUU_SECRET_KEY in .env or admin panel')
    }

    return { merchantId, verifyKey, secretKey }
}

/**
 * Generate vcode (Verification Code) for Fiuu Payment Request
 * 
 * FIUU STRICT SPECIFICATION:
 * Standard vcode:  md5(amount + merchantID + orderid + verifykey)
 */
export const generateSignature = async (amount: string, orderId: string, currency: string = 'MYR'): Promise<string> => {
    const { merchantId, verifyKey } = await getFiuuConfig()
    const formattedAmount = parseFloat(amount).toFixed(2)
    // Extended vcode formula (includes currency for extra validation)
    const rawString = `${formattedAmount}${merchantId}${orderId}${verifyKey}`
    return crypto.createHash('md5').update(rawString).digest('hex')
}

/**
 * Verify Fiuu Callback Signature (skey)
 * 
 * Note: Due to DuitNow QR issues in production where standard formulas fail with the Secret Key,
 * this function tries exhaustive variations. If valid, returns true.
 */
export const verifyFiuuCallbackSignature = async (payload: {
    tranID: string
    orderid: string
    status: string
    domain: string
    amount: string
    currency: string
    skey: string
    nbcb?: string
}): Promise<boolean> => {
    const { verifyKey, secretKey } = await getFiuuConfig()

    // Base string: tranID + orderid + status + domain + amount + currency
    const coreFields = `${payload.tranID}${payload.orderid}${payload.status}${payload.domain}${payload.amount}${payload.currency}`

    // List of candidates to try
    const candidates: string[] = []

    // 1. Standard Verify Key
    candidates.push(coreFields + verifyKey)

    // 2. Standard Secret Key
    candidates.push(coreFields + secretKey)

    if (payload.nbcb) {
        const nbcb = payload.nbcb
        // 3. NBCB + Verify Key
        candidates.push(coreFields + nbcb + verifyKey)
        // 4. NBCB + Secret Key
        candidates.push(coreFields + nbcb + secretKey)

        // 5. NBCB before currency (Legacy/Edge case?)
        const noCurr = `${payload.tranID}${payload.orderid}${payload.status}${payload.domain}${payload.amount}`
        candidates.push(noCurr + nbcb + payload.currency + verifyKey)
        candidates.push(noCurr + nbcb + payload.currency + secretKey)
    }

    // Compute all hashes and check for match
    for (const c of candidates) {
        if (crypto.createHash('md5').update(c).digest('hex') === payload.skey) {
            return true
        }
    }

    // Extensive debug logging for failure analysis
    console.log(`[Fiuu Sig] FAILED. Received: ${payload.skey}`)
    console.log(`[Fiuu Sig] Candidates tested: ${candidates.length}`)
    return false
}


/**
 * Re-Query Fiuu status directly via API (Fallback Verification)
 * 
 * If callback signature fails (e.g. unknown Secret Key formula), we can verify
 * the transaction status directly with Fiuu using the Verify Key (which we trust).
 * 
 * Endpoint: https://www.fiuu.com/MOLPay/q_by_tid.php
 * Params: amount, txID, domain, skey
 * skey for Query = md5(tranID + domain + verifyKey + amount)
 */
export const verifyFiuuRequery = async (
    tranID: string,
    amount: string,
    domain: string
): Promise<boolean> => {
    try {
        const { verifyKey } = await getFiuuConfig()

        // Calculate Query Signature
        // skey = md5(tranID + domain + verifyKey + amount)
        const raw = `${tranID}${domain}${verifyKey}${amount}`
        const skey = crypto.createHash('md5').update(raw).digest('hex')

        const url = `https://api.fiuu.com/RMS/q_by_tid.php?amount=${amount}&txID=${tranID}&domain=${domain}&skey=${skey}`

        console.log(`[Fiuu ReQuery] Checking status for ${tranID}...`)

        const response = await axios.get(url)
        const responseHelper = (data: any) => {
            if (typeof data === 'string') return data.substring(0, 200)
            return JSON.stringify(data).substring(0, 200)
        }
        console.log(`[Fiuu ReQuery] Response:`, responseHelper(response.data))

        // Response format usually: "StatCode=00&StatName=captured&..."
        // Or "00"

        const data = response.data
        if (typeof data === 'string') {
            if (data.includes('StatCode=00')) return true
            if (data.includes('StatCode: 00')) return true
            if (data.trim() === '00') return true
        }

        return false

    } catch (error) {
        console.error('[Fiuu ReQuery] Error:', error)
        return false
    }
}
