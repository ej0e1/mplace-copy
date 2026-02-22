import express from 'express'
import { randomUUID } from 'crypto'
import multer from 'multer'
import { body, validationResult } from 'express-validator'
import { authenticate, AuthRequest } from '../middleware/auth'
import { sanitizeInput } from '../middleware/security'
import { prisma } from '../utils/prisma'
import { orderService } from '../services/orderService'
import { sendEmail } from '../services/mailService'
import { getGatewayCredentials, getGatewayEnvironment } from '../utils/gatewayCredentials'
import {
  buildSenangPayCheckoutParams,
  buildSenangPayPaymentUrl,
  generateSenangPayOrderId,
  hasSenangPayAmount,
  isSuccessfulSenangPayStatus,
  parseSenangPayAmount,
  resolveSenangPayMode,
  SenangPayWebhookPayload,
  toSenangPayAmount,
  verifySenangPayWebhookHash,
} from '../payment/senangpay'
import { getRequirementFlagsByTiming, validateBuyerContactFormat, validateBuyerContactRequirements } from '../utils/buyerContact'

const router = express.Router()
const upload = multer()

function cleanEnv(value: string | undefined): string {
  if (!value) return ''
  return value.trim().replace(/^['"]|['"]$/g, '')
}

function senangPayAck(res: express.Response) {
  return res.status(200).type('text/plain').send('OK')
}

async function getPreferredCurrencyOrThrow(): Promise<'MYR'> {
  const settings = await prisma.platformConfig.findFirst({
    select: { defaultCurrency: true },
  })
  const preferredCurrency = (settings?.defaultCurrency || '').toUpperCase()
  if (preferredCurrency !== 'MYR') {
    throw new Error(`SenangPay requires preferredCurrency MYR, received ${preferredCurrency || 'unset'}`)
  }
  return 'MYR'
}

router.post(
  '/create-payment',
  authenticate,
  sanitizeInput,
  [
    body('orderData').notEmpty().isObject(),
    body('orderData.items').isArray().notEmpty(),
    body('orderData.buyerContactEmail').optional().isString().isLength({ max: 255 }),
    body('orderData.buyerWhatsapp').optional().isString().isLength({ max: 20 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const creds = await getGatewayCredentials('senangpay')
      // Prioritize env vars so deployments can force sandbox/live credentials safely.
      const merchantId = cleanEnv(process.env.SENANGPAY_MERCHANT_ID || creds.merchantId)
      const secretKey = cleanEnv(process.env.SENANGPAY_SECRET_KEY || creds.secretKey)
      const returnUrl = cleanEnv(process.env.SENANGPAY_RETURN_URL || creds.returnUrl || `${process.env.FRONTEND_URL}/payment/success`)
      const backendBaseUrl = process.env.BACKEND_URL || process.env.FRONTEND_URL?.replace(':3000', ':5000') || ''
      const callbackUrl = cleanEnv(process.env.SENANGPAY_CALLBACK_URL || creds.callbackUrl || `${backendBaseUrl}/api/payment/senangpay/webhook`)

      if (!merchantId || !secretKey || merchantId.includes('*')) {
        return res.status(500).json({ error: 'SenangPay not configured' })
      }

      const configuredEnv = await getGatewayEnvironment('senangpay')
      const mode = resolveSenangPayMode(process.env.SENANGPAY_MODE || configuredEnv)
      const currency = await getPreferredCurrencyOrThrow()

      const { orderData } = req.body
      const items = Array.isArray(orderData?.items) ? orderData.items : []
      const buyerContactEmail = orderData?.buyerContactEmail
      const buyerWhatsapp = orderData?.buyerWhatsapp
      validateBuyerContactFormat({ buyerContactEmail, buyerWhatsapp })
      if (items.length === 0) {
        return res.status(400).json({ error: 'No items provided' })
      }

      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, email: true, firstName: true, lastName: true, phoneNumber: true }
      })

      if (!user) {
        return res.status(401).json({ error: 'User not found' })
      }

      const productIds = items.map((i: any) => i.productId)
      const products = await prisma.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        include: { variants: true }
      })
      const requirementFlags = getRequirementFlagsByTiming(products)
      validateBuyerContactRequirements({
        requireEmail: requirementFlags.before.requireEmail,
        requireWhatsapp: requirementFlags.before.requireWhatsapp,
        buyerContactEmail,
        buyerWhatsapp,
      })

      let totalAmount = 0
      const itemsWithPrices = items.map((item: any) => {
        const product = products.find((p) => p.id === item.productId)
        if (!product) return item
        const variant = item.variantId ? product.variants.find(v => v.id === item.variantId) : null
        const activePrice = variant ? Number(variant.price) : Number(product.price)
        totalAmount += activePrice * Number(item.quantity || 0)
        return {
          ...item,
          price: activePrice,
        }
      })

      const orderId = generateSenangPayOrderId('MP')
      const amountMYR = Number(toSenangPayAmount(totalAmount))

      console.log('[senangpay] create-payment:')
      console.log({
        orderId,
        amountMYR,
        currency,
      })

      if (amountMYR < 2.00) {
        return res.status(400).json({
          error: `Minimum transaction amount is MYR 2.00 (Current: MYR ${amountMYR.toFixed(2)})`
        })
      }

      await orderService.createPendingOrders({
        buyerId: req.userId!,
        items: itemsWithPrices,
        paymentMethod: 'senangpay',
        senangpayOrderId: orderId,
        buyerContactEmail,
        buyerWhatsapp,
      })

      const successReturnUrl = `${returnUrl}${returnUrl.includes('?') ? '&' : '?'}senangpay=return&order_id=${encodeURIComponent(orderId)}`

      const params = buildSenangPayCheckoutParams({
        secretKey,
        detail: `Marketplace order ${orderId}`,
        amount: amountMYR,
        orderId,
        name: `${user.firstName} ${user.lastName}`.trim() || user.email,
        email: user.email,
        phone: user.phoneNumber || '0000000000',
        returnUrl: successReturnUrl,
        callbackUrl,
      })

      const paymentUrl = buildSenangPayPaymentUrl(mode, merchantId, params)

      return res.json({
        gateway: 'senangpay',
        mode,
        orderId,
        paymentUrl,
        amount: params.amount,
      })
    } catch (error: any) {
      console.error('[senangpay] create-payment error:', error)
      return res.status(500).json({ error: error.message || 'Failed to create SenangPay payment' })
    }
  }
)

// ─── Wallet Top-up via SenangPay ────────────────────────────────────────────
router.post(
  '/wallet-topup',
  authenticate,
  sanitizeInput,
  [body('amount').isFloat({ min: 2 })],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const creds = await getGatewayCredentials('senangpay')
      const merchantId = cleanEnv(process.env.SENANGPAY_MERCHANT_ID || creds.merchantId)
      const secretKey = cleanEnv(process.env.SENANGPAY_SECRET_KEY || creds.secretKey)
      const frontendBase = process.env.FRONTEND_URL || 'https://yonko.my'
      const returnUrl = cleanEnv(process.env.SENANGPAY_RETURN_URL || creds.returnUrl || `${frontendBase}/wallet`)
      const backendBaseUrl = process.env.BACKEND_URL || process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : frontendBase
      const callbackUrl = cleanEnv(process.env.SENANGPAY_CALLBACK_URL || creds.callbackUrl || `${backendBaseUrl}/api/payment/senangpay/webhook`)

      if (!merchantId || !secretKey || merchantId.includes('*')) {
        return res.status(500).json({ error: 'SenangPay not configured' })
      }

      const configuredEnv = await getGatewayEnvironment('senangpay')
      const mode = resolveSenangPayMode(process.env.SENANGPAY_MODE || configuredEnv)
      await getPreferredCurrencyOrThrow()

      const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, email: true, firstName: true, lastName: true, phoneNumber: true, wallet: { select: { id: true } } }
      })
      if (!user) return res.status(401).json({ error: 'User not found' })

      const amountMYR = parseFloat(req.body.amount)
      const refId = generateSenangPayOrderId('WLT')

      const topupReturnUrl = `${returnUrl}${returnUrl.includes('?') ? '&' : '?'}topup=1&ref=${encodeURIComponent(refId)}`

      const params = buildSenangPayCheckoutParams({
        secretKey,
        detail: `Wallet top-up (${refId})`,
        amount: amountMYR,
        orderId: refId,
        name: `${user.firstName} ${user.lastName}`.trim() || user.email,
        email: user.email,
        phone: user.phoneNumber || '0000000000',
        returnUrl: topupReturnUrl,
        callbackUrl,
      })

      const paymentUrl = buildSenangPayPaymentUrl(mode, merchantId, params)

      return res.json({ gateway: 'senangpay', mode, refId, paymentUrl, amount: amountMYR })
    } catch (error: any) {
      console.error('[senangpay] wallet-topup error:', error)
      return res.status(500).json({ error: error.message || 'Failed to initiate wallet top-up' })
    }
  }
)

router.get('/order/:orderId/summary', authenticate, async (req: AuthRequest, res) => {
  try {
    const buyerId = req.userId!
    const orderId = String(req.params.orderId || '').trim()
    await getPreferredCurrencyOrThrow()
    if (!orderId) {
      return res.status(400).json({ error: 'Missing order reference' })
    }

    const orders = await prisma.order.findMany({
      where: {
        buyerId,
        senangpayOrderId: orderId,
        status: { in: ['completed', 'pending_delivery'] },
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                requireEmail: true,
                requireWhatsapp: true,
                requireContactAfterPayment: true,
                contactInstruction: true,
              },
            },
            variant: true,
            keys: {
              select: { keyValue: true, soldAt: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not ready yet' })
    }

    const totalAmount = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
    const items = orders.flatMap((order) =>
      order.items.map((item) => ({
        productTitle: item.variant?.variantName ? `${item.product?.title} - ${item.variant.variantName}` : (item.product?.title || 'Product'),
        quantity: item.quantity,
        price: Number(item.price),
        keys: item.keys?.map((k) => k.keyValue) || [],
        orderId: order.id,
      }))
    )

    return res.json({
      orderRef: orderId,
      orders: orders.map((o) => ({
        id: o.id,
        status: o.status,
        buyerContactEmail: o.buyerContactEmail,
        buyerWhatsapp: o.buyerWhatsapp,
        items: o.items,
      })),
      totalAmount,
      items,
    })
  } catch (error: any) {
    console.error('[senangpay] order summary error:', error)
    return res.status(500).json({ error: 'Failed to fetch order summary' })
  }
})

router.post('/webhook', upload.none(), async (req, res) => {
  const payload = { ...req.query, ...req.body } as SenangPayWebhookPayload

  const {
    status_id: status,
    order_id: orderId,
    transaction_id: transactionId,
    hash,
    msg,
  } = payload

  console.log('[senangpay] webhook received', {
    orderId,
    status,
    hasHash: Boolean(hash),
    transactionId,
    payload, // Log the full payload to see what fields are present
  })

  if (!orderId) {
    console.warn('[senangpay] webhook rejected: missing order_id')
    return senangPayAck(res)
  }

  try {
    await getPreferredCurrencyOrThrow()

    const creds = await getGatewayCredentials('senangpay')
    const merchantId = cleanEnv(process.env.SENANGPAY_MERCHANT_ID || creds.merchantId)
    const secretKey = cleanEnv(process.env.SENANGPAY_SECRET_KEY || creds.secretKey)

    if (!secretKey) {
      console.error('[senangpay] webhook rejected: missing secret key configuration')
      return senangPayAck(res)
    }

    const relatedOrders = await prisma.order.findMany({
      where: { senangpayOrderId: orderId },
      select: {
        id: true,
        buyerId: true,
        sellerId: true,
        totalAmount: true,
        status: true,
        paidAt: true,
      },
    })

    if (relatedOrders.length === 0) {
      console.warn('[senangpay] webhook rejected: order not found', { orderId })
      return senangPayAck(res)
    }

    const anyPaid = relatedOrders.some((o) => o.paidAt || o.status !== 'pending')
    if (anyPaid && !relatedOrders.some((o) => o.status === 'pending')) {
      console.log('[senangpay] webhook ignored: already processed', { orderId })
      return senangPayAck(res)
    }

    // 1. Check if status is successful first
    if (!isSuccessfulSenangPayStatus(status)) {
      console.log('[senangpay] payment not successful (declined/failed)', { orderId, status, msg })
      // We accept the webhook but don't finalize the order
      return senangPayAck(res)
    }

    // 2. Convert expected amount to MYR for verification
    // Since we created the payment in MYR, we must verify against the MYR value
    const expectedAmountMYR = Number(toSenangPayAmount(relatedOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0)))

    // Allow a small margin of error for float math (1 cent)
    const expectedAmountStr = toSenangPayAmount(expectedAmountMYR)
    const amountProvided = hasSenangPayAmount(payload)
    const paidAmount = parseSenangPayAmount(payload)
    const paidAmountStr = toSenangPayAmount(paidAmount)

    // 3. Verify Hash using the MYR amount
    const hashValid = verifySenangPayWebhookHash({
      payload,
      secretKey,
      expectedAmount: expectedAmountMYR, // Pass MYR amount
      merchantId,
    })

    if (!hashValid) {
      console.warn('[senangpay] webhook rejected: hash mismatch', { orderId })
      return senangPayAck(res)
    }

    // 4. Verify Amount
    if (amountProvided && paidAmountStr !== expectedAmountStr) {
      // Check for small floating point diff (e.g. 7.94 vs 7.95)
      const diff = Math.abs(paidAmount - expectedAmountMYR)
      if (diff > 0.05) { // Allow 5 cents margin
        console.warn('[senangpay] webhook rejected: amount mismatch', {
          orderId,
          paidAmount: paidAmountStr,
          expectedAmount: expectedAmountStr,
          diff
        })
        return senangPayAck(res)
      }
    }

    if (!amountProvided) {
      console.warn('[senangpay] webhook amount not provided; skipping amount mismatch check', {
        orderId,
        expectedAmount: expectedAmountStr,
      })
    }

    const finalizeResult = await orderService.finalizeSenangPayOrder(orderId, transactionId || orderId)

    if ((finalizeResult as any).alreadyProcessed) {
      return senangPayAck(res)
    }

    const finalizedOrders = await prisma.order.findMany({
      where: { senangpayOrderId: orderId },
      select: { id: true, buyerId: true, sellerId: true }
    })

    const buyerId = finalizedOrders[0]?.buyerId
    if (buyerId) {
      await prisma.notification.create({
        data: {
          id: randomUUID(),
          userId: buyerId,
          orderId: finalizedOrders[0]?.id,
          type: 'payment_received',
          title: 'Payment Confirmed',
          message: `Your payment for order reference ${orderId} has been confirmed.`,
          isRead: false,
        }
      })

      const cart = await prisma.cart.findUnique({ where: { userId: buyerId } })
      if (cart) {
        await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
      }

      const buyer = await prisma.user.findUnique({
        where: { id: buyerId },
        select: { email: true, firstName: true }
      })

      if (buyer?.email) {
        const subject = `Payment confirmed - ${orderId}`
        const text = `Hi ${buyer.firstName}, your payment for order ${orderId} was successful.`
        const html = `<p>Hi ${buyer.firstName},</p><p>Your payment for order <strong>${orderId}</strong> was successful.</p>`
        try {
          await sendEmail(buyer.email, subject, text, html)
        } catch (emailError) {
          console.error('[senangpay] failed to send confirmation email:', emailError)
        }
      }
    }

    const sellerIds = Array.from(new Set(finalizedOrders.map((o) => o.sellerId)))
    for (const sellerId of sellerIds) {
      await prisma.notification.create({
        data: {
          id: randomUUID(),
          userId: sellerId,
          orderId: finalizedOrders.find((o) => o.sellerId === sellerId)?.id,
          type: 'order_paid',
          title: 'Order Paid',
          message: `A SenangPay order (${orderId}) has been paid.`,
          isRead: false,
        }
      })
    }

    console.log('[senangpay] webhook processed successfully', { orderId, count: finalizedOrders.length })
    return senangPayAck(res)
  } catch (error: any) {
    console.error('[senangpay] webhook processing error:', error)
    return senangPayAck(res)
  }
})
// ─── Standalone Checkout Page Endpoints ──────────────────────────────────────

// GET /checkout/:orderId — Fetch order details for the checkout page
router.get('/checkout/:orderId', authenticate, async (req: AuthRequest, res) => {
  try {
    const orderId = String(req.params.orderId || '').trim()
    if (!orderId) {
      return res.status(400).json({ error: 'Missing order ID' })
    }

    // Look up by primary id first, then by senangpayOrderId
    let orders = await prisma.order.findMany({
      where: { id: orderId, buyerId: req.userId! },
      include: {
        items: {
          include: {
            product: { select: { id: true, title: true, imageUrl: true, price: true } },
            variant: true,
          },
        },
      },
    })

    if (orders.length === 0) {
      orders = await prisma.order.findMany({
        where: { senangpayOrderId: orderId, buyerId: req.userId! },
        include: {
          items: {
            include: {
              product: { select: { id: true, title: true, imageUrl: true, price: true } },
              variant: true,
            },
          },
        },
      })
    }

    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found' })
    }

    await getPreferredCurrencyOrThrow()
    const totalAmountMYR = Number(toSenangPayAmount(orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)))
    const alreadyPaid = orders.every((o) => o.paidAt || !['pending'].includes(o.status))

    return res.json({
      orderId,
      senangpayOrderId: orders[0].senangpayOrderId || null,
      status: alreadyPaid ? 'paid' : 'pending',
      totalAmountMYR: parseFloat(totalAmountMYR.toFixed(2)),
      items: orders.flatMap((order) =>
        order.items.map((item) => ({
          productTitle: item.variant?.variantName ? `${item.product?.title} - ${item.variant.variantName}` : (item.product?.title || 'Product'),
          imageUrl: item.product?.imageUrl || null,
          quantity: item.quantity,
          price: Number(item.price),
        }))
      ),
    })
  } catch (error: any) {
    console.error('[senangpay] checkout fetch error:', error)
    return res.status(500).json({ error: 'Failed to fetch order details' })
  }
})

// POST /checkout-pay — Create SenangPay payment for an existing order
router.post(
  '/checkout-pay',
  authenticate,
  sanitizeInput,
  [
    body('orderId').isString().notEmpty(),
    body('name').isString().notEmpty().isLength({ max: 100 }),
    body('email').isEmail().isLength({ max: 255 }),
    body('phone').isString().notEmpty().isLength({ max: 20 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { orderId, name, email, phone } = req.body

      // Find the order(s) by primary id or senangpayOrderId
      let orders = await prisma.order.findMany({
        where: { id: orderId, buyerId: req.userId! },
        select: { id: true, status: true, totalAmount: true, paidAt: true, senangpayOrderId: true, buyerId: true },
      })

      if (orders.length === 0) {
        orders = await prisma.order.findMany({
          where: { senangpayOrderId: orderId, buyerId: req.userId! },
          select: { id: true, status: true, totalAmount: true, paidAt: true, senangpayOrderId: true, buyerId: true },
        })
      }

      if (orders.length === 0) {
        return res.status(404).json({ error: 'Order not found' })
      }

      const alreadyPaid = orders.every((o) => o.paidAt || !['pending'].includes(o.status))
      if (alreadyPaid) {
        return res.status(400).json({ error: 'Order is already paid' })
      }

      // Get SenangPay credentials
      const creds = await getGatewayCredentials('senangpay')
      const merchantId = cleanEnv(process.env.SENANGPAY_MERCHANT_ID || creds.merchantId)
      const secretKey = cleanEnv(process.env.SENANGPAY_SECRET_KEY || creds.secretKey)
      const frontendBase = process.env.FRONTEND_URL || 'https://yonko.my'
      const returnUrl = cleanEnv(process.env.SENANGPAY_RETURN_URL || creds.returnUrl || `${frontendBase}/payment/success`)
      const backendBaseUrl = process.env.BACKEND_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : frontendBase)
      const callbackUrl = cleanEnv(process.env.SENANGPAY_CALLBACK_URL || creds.callbackUrl || `${backendBaseUrl}/api/payment/senangpay/webhook`)

      if (!merchantId || !secretKey || merchantId.includes('*')) {
        return res.status(500).json({ error: 'SenangPay not configured' })
      }

      const configuredEnv = await getGatewayEnvironment('senangpay')
      const mode = resolveSenangPayMode(process.env.SENANGPAY_MODE || configuredEnv)
      await getPreferredCurrencyOrThrow()

      const totalAmountMYR = Number(toSenangPayAmount(orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)))

      if (totalAmountMYR < 2.00) {
        return res.status(400).json({
          error: `Minimum transaction amount is MYR 2.00 (Current: MYR ${totalAmountMYR.toFixed(2)})`
        })
      }

      // Use existing senangpayOrderId if available, or generate a new one
      let spOrderId = orders[0].senangpayOrderId
      if (!spOrderId) {
        spOrderId = generateSenangPayOrderId('MP')
        // Update orders with the new SenangPay order ID
        await prisma.order.updateMany({
          where: { id: { in: orders.map((o) => o.id) } },
          data: { senangpayOrderId: spOrderId },
        })
      }

      const successReturnUrl = `${returnUrl}${returnUrl.includes('?') ? '&' : '?'}senangpay=return&order_id=${encodeURIComponent(spOrderId)}`

      const params = buildSenangPayCheckoutParams({
        secretKey,
        detail: `Marketplace order ${spOrderId}`,
        amount: totalAmountMYR,
        orderId: spOrderId,
        name,
        email,
        phone,
        returnUrl: successReturnUrl,
        callbackUrl,
      })

      const paymentUrl = buildSenangPayPaymentUrl(mode, merchantId, params)

      console.log('[senangpay] checkout-pay created:', { spOrderId, mode, amount: params.amount })

      return res.json({
        gateway: 'senangpay',
        mode,
        orderId: spOrderId,
        paymentUrl,
        amount: params.amount,
      })
    } catch (error: any) {
      console.error('[senangpay] checkout-pay error:', error)
      return res.status(500).json({ error: error.message || 'Failed to create payment' })
    }
  }
)

// GET /checkout/:orderId/status — Verify payment status from DB (used by success page)
router.get('/checkout/:orderId/status', authenticate, async (req: AuthRequest, res) => {
  try {
    const orderId = String(req.params.orderId || '').trim()
    if (!orderId) {
      return res.status(400).json({ error: 'Missing order ID' })
    }

    // Look up by primary id first, then senangpayOrderId
    let orders = await prisma.order.findMany({
      where: { id: orderId, buyerId: req.userId! },
      select: { id: true, status: true, paidAt: true, senangpayOrderId: true, totalAmount: true },
    })

    if (orders.length === 0) {
      orders = await prisma.order.findMany({
        where: { senangpayOrderId: orderId, buyerId: req.userId! },
        select: { id: true, status: true, paidAt: true, senangpayOrderId: true, totalAmount: true },
      })
    }

    if (orders.length === 0) {
      return res.status(404).json({ error: 'Order not found' })
    }

    const isPaid = orders.some((o) => o.paidAt !== null)
    const isPending = orders.some((o) => o.status === 'pending')
    await getPreferredCurrencyOrThrow()
    const totalAmountMYR = Number(toSenangPayAmount(orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)))

    return res.json({
      orderId,
      payment_status: isPaid ? 'paid' : isPending ? 'pending' : 'failed',
      paid_at: orders.find((o) => o.paidAt)?.paidAt || null,
      totalAmountMYR: parseFloat(totalAmountMYR.toFixed(2)),
    })
  } catch (error: any) {
    console.error('[senangpay] checkout status error:', error)
    return res.status(500).json({ error: 'Failed to fetch payment status' })
  }
})

export default router
