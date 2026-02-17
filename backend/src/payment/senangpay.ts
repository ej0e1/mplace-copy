import crypto from 'crypto'

export type SenangPayMode = 'sandbox' | 'live'

export interface SenangPayCheckoutParams {
  detail: string
  amount: string
  order_id: string
  name: string
  email: string
  phone?: string
  return_url?: string
  callback_url?: string
  hash: string
}

export interface SenangPayWebhookPayload {
  merchant_id?: string
  order_id?: string
  amount?: string
  amount_paid?: string
  status?: string
  status_id?: string
  hash?: string
  transaction_id?: string
  msg?: string
}

export function resolveSenangPayMode(input?: string): SenangPayMode {
  const normalized = (input || '').toLowerCase().trim()
  if (normalized === 'live' || normalized === 'production') {
    return 'live'
  }
  return 'sandbox'
}

export function getSenangPayBaseUrl(mode: SenangPayMode): string {
  // Payment form host:
  // - Live: app.senangpay.my
  // - Sandbox: sandbox.senangpay.my
  return mode === 'live' ? 'https://app.senangpay.my' : 'https://sandbox.senangpay.my'
}

export function toSenangPayAmount(amount: number): string {
  return Math.max(0, Number(amount) || 0).toFixed(2)
}

export function generateSenangPayOrderId(prefix = 'SP'): string {
  const ts = Date.now().toString(36).toUpperCase()
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase()
  return `${prefix}-${ts}-${rand}`
}

export function generateSenangPayRequestHash(secretKey: string, detail: string, amount: string, orderId: string): string {
  // SenangPay SHA256: hash_hmac('sha256', secretKey + detail + amount + order_id, secretKey)
  return crypto
    .createHmac('sha256', secretKey)
    .update(`${secretKey}${detail}${amount}${orderId}`)
    .digest('hex')
}

export function buildSenangPayCheckoutParams(input: {
  secretKey: string
  detail: string
  amount: number
  orderId: string
  name: string
  email: string
  phone?: string
  returnUrl?: string
  callbackUrl?: string
}): SenangPayCheckoutParams {
  const amount = toSenangPayAmount(input.amount)
  const hash = generateSenangPayRequestHash(input.secretKey, input.detail, amount, input.orderId)

  return {
    detail: input.detail,
    amount,
    order_id: input.orderId,
    name: input.name,
    email: input.email,
    phone: input.phone || '',
    return_url: input.returnUrl,
    callback_url: input.callbackUrl,
    hash,
  }
}

export function buildSenangPayPaymentUrl(mode: SenangPayMode, merchantId: string, params: SenangPayCheckoutParams): string {
  const base = `${getSenangPayBaseUrl(mode)}/payment/${merchantId}`
  const query = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).length > 0) {
      query.set(key, String(value))
    }
  }

  return `${base}?${query.toString()}`
}

function normalize(value: string | undefined): string {
  return (value || '').trim().toLowerCase()
}

export function isSuccessfulSenangPayStatus(rawStatus: string | undefined): boolean {
  const status = normalize(rawStatus)
  return status === '1' || status === 'success' || status === 'succeeded' || status === 'paid'
}

export function parseSenangPayAmount(payload: SenangPayWebhookPayload): number {
  // Case-insensitive lookup
  const normalized: Record<string, string | undefined> = {}
  for (const key of Object.keys(payload)) {
    normalized[key.toLowerCase()] = (payload as any)[key]
  }

  const amountRaw = (normalized['amount'] || '').trim()
  const amountPaidRaw = (normalized['amount_paid'] || normalized['paid_amount'] || '').trim()

  if (amountRaw && amountRaw.includes('.')) {
    const parsed = Number.parseFloat(amountRaw)
    return Number.isFinite(parsed) ? parsed : 0
  }

  if (amountPaidRaw) {
    const parsed = Number.parseFloat(amountPaidRaw)
    if (!Number.isFinite(parsed)) return 0
    if (!amountPaidRaw.includes('.')) return parsed / 100
    return parsed
  }

  if (amountRaw) {
    const parsed = Number.parseFloat(amountRaw)
    if (!Number.isFinite(parsed)) return 0
    if (!amountRaw.includes('.')) return parsed / 100
    return parsed
  }

  return 0
}

export function hasSenangPayAmount(payload: SenangPayWebhookPayload): boolean {
  const normalized: Record<string, string | undefined> = {}
  for (const key of Object.keys(payload)) {
    normalized[key.toLowerCase()] = (payload as any)[key]
  }

  const candidates = [
    normalized['amount'],
    normalized['amount_paid'],
    normalized['paid_amount'],
  ]

  return candidates.some((v) => typeof v === 'string' && v.trim().length > 0)
}

export function verifySenangPayWebhookHash(input: {
  payload: SenangPayWebhookPayload
  secretKey: string
  expectedAmount: number
  merchantId?: string
}): boolean {
  const payloadHash = normalize(input.payload.hash)
  if (!payloadHash) return false

  const orderId = input.payload.order_id || ''
  const status = input.payload.status || input.payload.status_id || ''
  const txnId = input.payload.transaction_id || ''
  const msg = input.payload.msg || ''
  const amount = toSenangPayAmount(input.expectedAmount)

  // SenangPay callback hash: md5(secretKey + status_id + order_id + transaction_id + msg)
  const md5CallbackStyle = crypto
    .createHash('md5')
    .update(`${input.secretKey}${status}${orderId}${txnId}${msg}`)
    .digest('hex')

  // HMAC-SHA256 variant: hash_hmac('sha256', secretKey + status + order_id + transaction_id + msg, secretKey)
  const hmacSha256 = crypto
    .createHmac('sha256', input.secretKey)
    .update(`${input.secretKey}${status}${orderId}${txnId}${msg}`)
    .digest('hex')

  return [md5CallbackStyle, hmacSha256].some((candidate) => normalize(candidate) === payloadHash)
}
