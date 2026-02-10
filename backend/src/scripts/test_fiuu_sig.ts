import crypto from 'crypto'

const data = {
    tranID: '3487465631',
    orderid: 'ORD1770707776369782',
    status: '00',
    domain: 'ezrenterprise',
    amount: '2.00',
    currency: 'RM',
    verifyKey: 'd6899c91e8bd8bdce9f6af718486a20c',
    skey: '68de309c31d671a836810af1362e4b94'
}

const patterns: Record<string, string> = {
    // Basic variations with Verify Key
    "vkey_amt_first_2.00": '2.00' + data.domain + data.orderid + data.status + data.verifyKey,
    "vkey_amt_first_2.0": '2.0' + data.domain + data.orderid + data.status + data.verifyKey,
    "vkey_amt_first_2": '2' + data.domain + data.orderid + data.status + data.verifyKey,

    "vkey_tran_first_2.00_RM": data.tranID + data.orderid + data.status + data.domain + '2.00' + 'RM' + data.verifyKey,
    "vkey_tran_first_2.00_MYR": data.tranID + data.orderid + data.status + data.domain + '2.00' + 'MYR' + data.verifyKey,
    "vkey_tran_first_2.00_NoCurr": data.tranID + data.orderid + data.status + data.domain + '2.00' + data.verifyKey,

    // Status Query style (Wait, but this is a callback)
    "molpay_standard_RM": data.tranID + data.orderid + data.status + data.domain + data.amount + 'RM',
    "molpay_standard_MYR": data.tranID + data.orderid + data.status + data.domain + data.amount + 'MYR',

    // prepended key
    "vkey_prepended": data.verifyKey + data.tranID + data.orderid + data.status + data.domain + data.amount + data.currency,
}

console.log('Target Skey:', data.skey)
Object.entries(patterns).forEach(([name, str]) => {
    const res = crypto.createHash('md5').update(str).digest('hex')
    console.log(`${name}: ${res} ${res === data.skey ? 'MATCH!!!' : ''}`)
})
