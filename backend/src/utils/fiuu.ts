import crypto from 'crypto'

interface FiuuConfig {
    merchantId: string
    verifyKey: string
    secretKey: string
}

const getFiuuConfig = (): FiuuConfig => {
    const merchantId = process.env.FIUU_MERCHANT_ID
    const verifyKey = process.env.FIUU_VERIFY_KEY
    const secretKey = process.env.FIUU_SECRET_KEY

    if (!merchantId || !verifyKey || !secretKey) {
        throw new Error('Missing Fiuu configuration. Please check FIUU_MERCHANT_ID, FIUU_VERIFY_KEY, and FIUU_SECRET_KEY in .env')
    }

    return { merchantId, verifyKey, secretKey }
}

/**
 * Generate vcode (Verification Code) for Fiuu Payment Request
 * 
 * FIUU STRICT SPECIFICATION:
 * Standard vcode:  md5(amount + merchantID + orderid + verifykey)
 * Extended vcode:  md5(amount + merchantID + orderid + verifykey + currency)
 * 
 * IMPORTANT: Fiuu requires MD5, NOT SHA256 for vcode.
 * Amount must be a string with exactly 2 decimal places (e.g. "12.00").
 */
export const generateSignature = (amount: string, orderId: string, currency: string = 'MYR'): string => {
    const { merchantId, verifyKey } = getFiuuConfig()
    const formattedAmount = parseFloat(amount).toFixed(2)
    // Extended vcode formula (includes currency for extra validation)
    const rawString = `${formattedAmount}${merchantId}${orderId}${verifyKey}`
    return crypto.createHash('md5').update(rawString).digest('hex')
}

/**
 * Verify Fiuu Callback Signature (skey)
 * 
 * FIUU callback signature varies based on merchant config AND payment channel:
 * 
 * Standard (no NBCB):
 *   MD5(tranID + orderid + status + domain + amount + currency + KEY)
 * 
 * NBCB mode (DuitNow QR, etc. — payload includes nbcb:"1"):
 *   MD5(tranID + orderid + status + domain + amount + currency + nbcb + KEY)
 * 
 * KEY can be either VERIFY_KEY (new) or SECRET_KEY (legacy).
 * 
 * RULES:
 * - Uses MD5 (NOT SHA256)
 * - Uses `domain` from callback payload (NOT merchantId from env)
 * - Uses `currency` as received from callback (e.g. "RM", NOT "MYR")
 * - No separators between fields
 * - Field order is strict
 * - Signature is valid if skey matches ANY valid variant
 */
export const verifyFiuuCallbackSignature = (payload: {
    tranID: string
    orderid: string
    status: string
    domain: string
    amount: string
    currency: string
    skey: string
    nbcb?: string
}): boolean => {
    const { verifyKey, secretKey } = getFiuuConfig()

    // Core fields: tranID + orderid + status + domain + amount + currency
    const coreFields = `${payload.tranID}${payload.orderid}${payload.status}${payload.domain}${payload.amount}${payload.currency}`

    // Build candidate strings based on whether nbcb is present
    const candidates: string[] = []

    if (payload.nbcb === '1') {
        // NBCB mode: core + nbcb + KEY
        candidates.push(coreFields + payload.nbcb + verifyKey)   // NBCB + verify_key
        candidates.push(coreFields + payload.nbcb + secretKey)   // NBCB + secret_key
    }
    // Always also test without nbcb (fallback)
    candidates.push(coreFields + verifyKey)   // Standard + verify_key
    candidates.push(coreFields + secretKey)   // Standard + secret_key

    // Compute all hashes and check for match
    for (let i = 0; i < candidates.length; i++) {
        const hash = crypto.createHash('md5').update(candidates[i]).digest('hex')
        console.log(`[Fiuu Sig] Variant ${i + 1}: ${hash}`)
        if (hash === payload.skey) {
            console.log(`[Fiuu Sig] MATCH on variant ${i + 1}`)
            return true
        }
    }

    console.log(`[Fiuu Sig] Received skey: ${payload.skey}`)
    console.log(`[Fiuu Sig] No variant matched`)
    return false
}
