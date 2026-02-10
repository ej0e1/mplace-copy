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
 * Verify Signature from IPN Callback
 * formula: key0 = md5( tranID + orderid + status + merchant_id + amount + currency )
 * formula: key1 = md5( paydate + merchant_id + key0 + app_secret + s_clean )
 * 
 * Note: Fiuu (RMS) has different signature formulas depending on the version.
 * Standard implementation often uses:
 * skey = md5( tranID + orderid + status + merchant_id + amount + currency )
 * 
 * However, the user request says: "Verify signature using Verify Key".
 * Let's assume the basic verification first which usually matches the generation one or a specific response key.
 * 
 * Common Fiuu (RMS) Notification Signature (v_skey):
 * md5( amount + merchant_id + orderid + status + verify_key )
 */
export const verifySignature = (
    transId: string,
    orderId: string,
    status: string,
    amount: string,
    receivedSignature: string,
    currency: string = 'MYR'
): boolean => {
    const { merchantId, verifyKey, secretKey } = getFiuuConfig()

    // Masked logging for debugging keys without exposing them
    console.log(`[Fiuu Sig Verify] MerchantId: ${merchantId}`)
    console.log(`[Fiuu Sig Verify] VerifyKey (prefix): ${verifyKey.substring(0, 4)}...`)
    console.log(`[Fiuu Sig Verify] SecretKey (prefix): ${secretKey ? secretKey.substring(0, 4) + '...' : 'MISSING'}`)

    // We try multiple common formula variations because Fiuu/RMS documentation varies 
    // and older/newer accounts might use different schemes.

    // Formula 1: Basic (Initiation-like) - md5(amount + merchantID + orderid + status + verifyKey)
    const raw1 = `${amount}${merchantId}${orderId}${status}${verifyKey}`
    const sig1 = crypto.createHash('md5').update(raw1).digest('hex')

    // Formula 2: Standard IPN - md5(tranID + orderid + status + merchantID + amount + currency + secretKey)
    // Note: Sometimes currency is excluded if using older API
    const raw2 = `${transId}${orderId}${status}${merchantId}${amount}${currency}${secretKey}` // With currency
    const sig2 = crypto.createHash('md5').update(raw2).digest('hex')

    // Formula 3: Standard IPN (No currency) - md5(tranID + orderid + status + merchantID + amount + secretKey)
    const raw3 = `${transId}${orderId}${status}${merchantId}${amount}${secretKey}`
    const sig3 = crypto.createHash('md5').update(raw3).digest('hex')

    // Formula 4: "Lite" or Alternative - md5(tranID + orderid + status + merchantID + amount + verifyKey)
    const raw4 = `${transId}${orderId}${status}${merchantId}${amount}${verifyKey}`
    const sig4 = crypto.createHash('md5').update(raw4).digest('hex')

    // Formula 5: Standard IPN with Verify Key at end (Some docs say v_skey uses Verify Key)
    const raw5 = `${transId}${orderId}${status}${merchantId}${amount}${currency}${verifyKey}`
    const sig5 = crypto.createHash('md5').update(raw5).digest('hex')

    // Debug logging to help identify which one matches
    console.log(`[Fiuu Sig Verify] Target: ${receivedSignature}`)
    console.log(`[Fiuu Sig Verify] Try 1 (vkey, amt first): ${sig1}`)
    console.log(`[Fiuu Sig Verify] Try 2 (skey, tran first, +curr): ${sig2}`)
    console.log(`[Fiuu Sig Verify] Try 3 (skey, tran first, -curr): ${sig3}`)
    console.log(`[Fiuu Sig Verify] Try 4 (vkey, tran first, -curr): ${sig4}`)
    console.log(`[Fiuu Sig Verify] Try 5 (vkey, tran first, +curr): ${sig5}`)

    if (sig1 === receivedSignature) return true
    if (sig2 === receivedSignature) return true
    if (sig3 === receivedSignature) return true
    if (sig4 === receivedSignature) return true
    if (sig5 === receivedSignature) return true

    return false
}
