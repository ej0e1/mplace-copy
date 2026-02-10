import crypto from 'crypto'

const data = {
    tranID: '3487585769',
    orderid: 'ORD1770711219123266',
    status: '00',
    domain: 'ezrenterprise',
    amount: '2.00',
    currency: 'RM',
    nbcb: '1',
    paydate: '2026-02-10 16:13:47',
    appcode: '',
    channel: 'RPP_DuitNowQR',
    verifyKey: 'd6899c91e8bd8bdce9f6af718486a20c',
    targetSkey: '759a5cfe66c99ac5deaf182ed1390e15',
    secretKey_placeHolder: 'd0271c2966b89d33176ef04f77a5e3bb'
}

console.log('Target:', data.targetSkey)

// Helper to test a string
const test = (name: string, str: string) => {
    const hash = crypto.createHash('md5').update(str).digest('hex')
    if (hash === data.targetSkey) {
        console.log(`MATCH FOUND [${name}]: ${hash}`)
        console.log(`Formula: ${str}`)
        process.exit(0)
    } else {
        // console.log(`${name}: ${hash}`)
    }
}

// Helper for Secret Key tests
const testSecret = (name: string, str: string) => {
    const hash = crypto.createHash('md5').update(str).digest('hex')
    if (hash === data.targetSkey) {
        console.log(`MATCH FOUND [${name}]: ${hash}`)
        console.log(`Formula: ${str}`)
        process.exit(0)
    } else {
        console.log(`[Secret] ${name}: ${hash}`)
    }
}

// 1. Standard Variations with VerifyKey 
test('std_vkey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + data.verifyKey)
test('std_nbcb_vkey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + data.nbcb + data.verifyKey)

// ... (Verify Key tests omitted for brevity, they failed)

console.log('--- Checking against Secret Key ---')
const SECRET = data.secretKey_placeHolder

// 1. Standard Secret Key (No NBCB)
testSecret('std_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + SECRET)

// 2. Standard Secret Key (With NBCB at end)
testSecret('std_nbcb_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + data.nbcb + SECRET)

// 3. NBCB before KEY (No currency)
testSecret('nbcb_skey_no_curr', data.tranID + data.orderid + data.status + data.domain + data.amount + data.nbcb + SECRET)

// 4. NBCB before Currency
testSecret('nbcb_before_curr_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.nbcb + data.currency + SECRET)

// 5. Amount "2" (No decimals)
const amt2 = '2'
testSecret('amt2_skey', data.tranID + data.orderid + data.status + data.domain + amt2 + data.currency + SECRET)
testSecret('amt2_nbcb_skey', data.tranID + data.orderid + data.status + data.domain + amt2 + data.currency + data.nbcb + SECRET)

// 6. Currency "MYR"
const currMYR = 'MYR'
testSecret('myr_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + currMYR + SECRET)
testSecret('myr_nbcb_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + currMYR + data.nbcb + SECRET)

// 7. Channel included?
testSecret('channel_skey', data.channel + data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + SECRET)
testSecret('channel_end_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + SECRET + data.channel)

// 8. Paydate included?
testSecret('paydate_skey', data.paydate + data.domain + data.tranID + data.orderid + data.status + data.amount + data.currency + SECRET)

// 9. ExtraP? (Just the raw string "extraP" or the value?)
// Value:
const extraP = '{"DbtrAgt":"ACDBMYK2","DbtrAcct_Type":"SVGS","TxnType":"DOMESTIC","refundability":"true","duitnowqr_indicator":"20260210ACDBMYK2030OQR02073561","metadata":"[]"}'
testSecret('extraP_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + extraP + SECRET)

// 11. Amount in Cents? "200"
testSecret('cents_skey', data.tranID + data.orderid + data.status + data.domain + '200' + data.currency + SECRET)
testSecret('cents_nbcb_skey', data.tranID + data.orderid + data.status + data.domain + '200' + data.currency + data.nbcb + SECRET)

// 12. NBCB placement madness
testSecret('nbcb_start_skey', data.nbcb + data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + SECRET)
testSecret('nbcb_after_tran_skey', data.tranID + data.nbcb + data.orderid + data.status + data.domain + data.amount + data.currency + SECRET)
testSecret('nbcb_after_order_skey', data.tranID + data.orderid + data.nbcb + data.status + data.domain + data.amount + data.currency + SECRET)
testSecret('nbcb_after_status_skey', data.tranID + data.orderid + data.status + data.nbcb + data.domain + data.amount + data.currency + SECRET)
testSecret('nbcb_after_domain_skey', data.tranID + data.orderid + data.status + data.domain + data.nbcb + data.amount + data.currency + SECRET)

// 13. Case sensitivity?
testSecret('upper_currency_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + 'RM' + SECRET)
testSecret('lower_currency_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + 'rm' + SECRET)

// 14. Maybe "channel" is used as the key salt?
// md5(core + channel + SECRET)
testSecret('channel_salt_skey', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + data.channel + SECRET)

// 15. The "Authorization" formula (key1)
// key0 = md5( tranID + orderid + status + merchant_id + amount + currency )
// key1 = md5( paydate + merchant_id + key0 + app_secret + s_clean )
// We don't have s_clean.
// But maybe `key0 + SECRET`?
const key0 = crypto.createHash('md5').update(data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency).digest('hex')
testSecret('double_hash_skey', key0 + SECRET)
testSecret('double_hash_nbcb_skey', key0 + data.nbcb + SECRET)

// 16. Just the SECRET?
testSecret('just_secret', SECRET)

// 17. Just the core fields without secret?
testSecret('no_secret', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency)

// 18. Maybe Verify Key IS used but with nbcb in a weird place?
test('nbcb_verify_key_start', data.nbcb + data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + data.verifyKey)
test('nbcb_verify_key_currency', data.tranID + data.orderid + data.status + data.domain + data.amount + data.nbcb + data.currency + data.verifyKey)

// 20. Minimal tests
testSecret('only_secret', SECRET)
testSecret('nbcb_secret', data.nbcb + SECRET)
testSecret('tran_secret', data.tranID + SECRET)
testSecret('order_secret', data.orderid + SECRET)
testSecret('amount_secret', data.amount + SECRET)
testSecret('domain_secret', data.domain + SECRET)

// 21. Maybe the key is wrong? Use the verify key as secret? 
const VKEY_AS_SKEY = data.verifyKey
test('vkey_as_secret_std', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + VKEY_AS_SKEY)
test('vkey_as_secret_nbcb', data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency + data.nbcb + VKEY_AS_SKEY)

// 22. What if nbcb is numeric 1? (Not string)
// JS treats it as string in concatenation usually.

// 23. Different order of nbcb?
// md5(tranID + orderid + status + domain + amount + nbcb + currency + SECRET)
testSecret('nbcb_between_amt_curr', data.tranID + data.orderid + data.status + data.domain + data.amount + data.nbcb + data.currency + SECRET)

// 24. Domain Case Sensitivity
const domainUpper = data.domain.toUpperCase()
testSecret('domain_upper_skey', data.tranID + data.orderid + data.status + domainUpper + data.amount + data.currency + SECRET)
testSecret('domain_upper_nbcb_skey', data.tranID + data.orderid + data.status + domainUpper + data.amount + data.currency + data.nbcb + SECRET)

// 25. Amount Zero Padding? (12 digits common in ISO8583)
// 2.00 -> 200 cents -> 000000000200
const amtPadded = '000000000200'
testSecret('amt_padded_skey', data.tranID + data.orderid + data.status + data.domain + amtPadded + data.currency + SECRET)

// 26. Amount simple "2"?
testSecret('amt_2_skey', data.tranID + data.orderid + data.status + data.domain + '2' + data.currency + SECRET)

// 27. Merchant ID instead of Domain? (Assume merchantId = domain for now, but test explicit string)
// If merchantId was numeric?
// We don't know it.




