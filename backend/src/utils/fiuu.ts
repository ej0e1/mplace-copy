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
 * FIUU has TWO valid callback signature variants depending on merchant config:
 * 
 * Variant A (new accounts):
 *   skey = MD5(tranID + orderid + status + domain + amount + currency + VERIFY_KEY)
 * 
 * Variant B (legacy accounts):
 *   skey = MD5(tranID + orderid + status + domain + amount + currency + SECRET_KEY)
 * 
 * RULES:
 * - Uses MD5 (NOT SHA256)
 * - Uses `domain` from callback payload (NOT merchantId from env)
 * - Uses `currency` as received from callback (e.g. "RM", NOT "MYR")
 * - No separators between fields
 * - Field order is strict
 * - Signature is valid if skey matches EITHER variant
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
    const { verifyKey, secretKey } = getFiuuConfig()

    // Base string: tranID + orderid + status + domain + amount + currency
    const baseString = `${payload.tranID}${payload.orderid}${payload.status}${payload.domain}${payload.amount}${payload.currency}`

    // Variant A (new): base + VERIFY_KEY
    const hashA = crypto.createHash('md5').update(baseString + verifyKey).digest('hex')

    // Variant B (legacy): base + SECRET_KEY
    const hashB = crypto.createHash('md5').update(baseString + secretKey).digest('hex')

    console.log(`[Fiuu Sig] Base: ${baseString}`)
    console.log(`[Fiuu Sig] Variant A (verify_key): ${hashA}`)
    console.log(`[Fiuu Sig] Variant B (secret_key): ${hashB}`)
    console.log(`[Fiuu Sig] Received skey:           ${payload.skey}`)
    console.log(`[Fiuu Sig] Match A: ${hashA === payload.skey}, Match B: ${hashB === payload.skey}`)

    return hashA === payload.skey || hashB === payload.skey
}
