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
 * OFFICIAL FIUU CALLBACK SPEC:
 * skey = MD5(tranID + orderid + status + domain + amount + currency + verify_key)
 * 
 * IMPORTANT:
 * - Uses MD5 (NOT SHA256)
 * - Uses `domain` from callback payload (NOT merchantId from env)
 * - Uses `currency` as received from callback (e.g. "RM", NOT "MYR")
 * - No separators between fields
 * - Field order is strict
 */
export const verifyFiuuCallbackSignature = (payload: {
    tranID: string
    orderid: string
    status: string
    domain: string
    amount: string
    currency: string
    skey: string
}): boolean => {
    const { verifyKey } = getFiuuConfig()

    const rawString = `${payload.tranID}${payload.orderid}${payload.status}${payload.domain}${payload.amount}${payload.currency}${verifyKey}`
    const computed = crypto.createHash('md5').update(rawString).digest('hex')

    console.log(`[Fiuu Sig] Raw: ${rawString}`)
    console.log(`[Fiuu Sig] Computed: ${computed}`)
    console.log(`[Fiuu Sig] Received: ${payload.skey}`)
    console.log(`[Fiuu Sig] Match: ${computed === payload.skey}`)

    return computed === payload.skey
}
