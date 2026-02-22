import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { orderService } from '../services/orderService'
import { getGatewayCredentials, getGatewayEnvironment } from '../utils/gatewayCredentials'
import { getRequirementFlagsByTiming, validateBuyerContactFormat, validateBuyerContactRequirements } from '../utils/buyerContact'

const router = express.Router()

// Simple USD to MYR conversion (in production, use real exchange rate API)
// ToyyibPay amounts are in MYR cents
async function convertUSDToMYRCents(amountUSD: number): Promise<number> {
    // Fetch current rate or use fallback
    try {
        const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD')
        const data = await response.json() as { rates?: { MYR?: number } }
        const rate = data.rates?.MYR || 4.5 // Fallback rate
        return Math.round(amountUSD * rate * 100) // Convert to cents
    } catch (error) {
        console.error('Exchange rate fetch failed, using fallback rate:', error)
        return Math.round(amountUSD * 4.5 * 100) // Fallback: 1 USD ≈ 4.5 MYR
    }
}

// Create ToyyibPay bill for order payment
router.post(
    '/create-bill',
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

            // Resolve credentials from DB first, env fallback
            const creds = await getGatewayCredentials('toyyibpay')
            const toyyibpaySecretKey = creds.secretKey || ''
            const toyyibpayCategoryCode = creds.categoryCode || ''

            // Resolve environment (sandbox/production) from DB
            const environment = await getGatewayEnvironment('toyyibpay')
            const isSandbox = environment === 'sandbox'
            const apiUrl = isSandbox
                ? 'https://dev.toyyibpay.com/index.php/api'
                : 'https://toyyibpay.com/index.php/api'
            const paymentUrl = isSandbox
                ? 'https://dev.toyyibpay.com'
                : 'https://toyyibpay.com'

            if (!toyyibpaySecretKey || !toyyibpayCategoryCode) {
                return res.status(500).json({ error: 'ToyyibPay not configured' })
            }

            const { orderData } = req.body
            const { items, buyerContactEmail, buyerWhatsapp } = orderData
            validateBuyerContactFormat({ buyerContactEmail, buyerWhatsapp })

            // Fetch user info for bill
            const user = await prisma.user.findUnique({
                where: { id: req.userId },
                select: { email: true, firstName: true, lastName: true, phoneNumber: true }
            })

            if (!user) {
                return res.status(401).json({ error: 'User not found' })
            }

            // Fetch products and calculate total in USD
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

            let totalUSD = 0
            const itemsWithPrices = items.map((item: any) => {
                const product = products.find(p => p.id === item.productId)
                if (!product) return item
                const variant = item.variantId ? product.variants.find((v: any) => v.id === item.variantId) : null
                const activePrice = variant ? Number(variant.price) : Number(product.price)
                totalUSD += activePrice * item.quantity
                return {
                    ...item,
                    price: activePrice
                }
            })

            // Convert to MYR cents for ToyyibPay
            const amountMYRCents = await convertUSDToMYRCents(totalUSD)

            // Generate unique reference
            const externalRef = `MP-${req.userId!.slice(-8)}-${Date.now()}`

            // Prepare ToyyibPay bill data
            const billData = new URLSearchParams({
                userSecretKey: toyyibpaySecretKey,
                categoryCode: toyyibpayCategoryCode,
                billName: 'Marketplace Purchase',
                billDescription: `Order with ${items.length} item(s)`,
                billPriceSetting: '1', // Fixed amount
                billPayorInfo: '1', // Require payer info
                billAmount: amountMYRCents.toString(),
                billReturnUrl: `${process.env.FRONTEND_URL}/cart?toyyibpay=return`,
                billCallbackUrl: `${process.env.BACKEND_URL || process.env.FRONTEND_URL?.replace(':3000', ':5000')}/api/toyyibpay/callback`,
                billExternalReferenceNo: externalRef,
                billTo: `${user.firstName} ${user.lastName}`,
                billEmail: user.email,
                billPhone: user.phoneNumber || '0000000000', // Use user's phone or fallback
                billSplitPayment: '0',
                billSplitPaymentArgs: '',
                billPaymentChannel: '2', // Both FPX & Credit Card
                billContentEmail: 'Thank you for your purchase!',
                billChargeToCustomer: '', // Charge on bill owner
                billExpiryDays: '1', // Bill expires in 1 day
            })

            // Create bill via ToyyibPay API
            console.log(`Sending request to ToyyibPay: ${apiUrl}/createBill`)

            const response = await fetch(`${apiUrl}/createBill`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: billData.toString(),
            })

            const text = await response.text()
            console.log(`ToyyibPay Response (${response.status}):`, text)

            // ToyyibPay sometimes returns errors as a plain string instead of JSON
            if (text.includes('KEY-DID-NOT-EXIST-OR-USER-IS-NOT-ACTIVE')) {
                return res.status(400).json({
                    error: 'Invalid ToyyibPay Credentials',
                    details: 'Your Secret Key or Category Code is incorrect for this environment (Sandbox vs Live) or your account is inactive.'
                })
            }

            if (!response.ok) {
                console.error(`ToyyibPay API error. Status: ${response.status} ${response.statusText}`)
                return res.status(500).json({
                    error: `Payment gateway returned error (${response.status})`,
                    details: text.slice(0, 200)
                })
            }

            let result
            try {
                result = JSON.parse(text)
            } catch (e) {
                console.error('Failed to parse ToyyibPay response as JSON:', text)
                return res.status(500).json({
                    error: 'Invalid response format from payment gateway',
                    status: response.status,
                    snippet: text.slice(0, 150)
                })
            }

            if (!Array.isArray(result) || !result[0]?.BillCode) {
                console.error('ToyyibPay bill creation failed. Data:', result)
                const errorMsg = result.msg || (typeof result === 'string' ? result : 'Unknown API error')
                return res.status(500).json({ error: `Payment gateway error: ${errorMsg}` })
            }

            const billCode = result[0].BillCode

            // CREATE PENDING ORDERS IN DATABASE (instead of in-memory storage)
            // This ensures orders are persisted and cart is NOT cleared yet
            try {
                await orderService.createPendingOrders({
                    buyerId: req.userId!,
                    items: itemsWithPrices,
                    paymentMethod: 'toyyibpay',
                    toyyibpayBillCode: billCode,
                    buyerContactEmail,
                    buyerWhatsapp,
                })
                console.log(`Created pending orders for billCode: ${billCode}`)
            } catch (orderError: any) {
                console.error('Failed to create pending orders:', orderError)
                // Don't fail the request - we still have the billCode
                // Callback can handle this case by looking up items differently
            }

            // Return payment URL
            res.json({
                billCode,
                paymentUrl: `${paymentUrl}/${billCode}`,
                externalRef,
            })

        } catch (error: any) {
            console.error('ToyyibPay create bill error:', error)
            res.status(500).json({ error: error.message || 'Failed to create payment' })
        }
    }
)

export default router
