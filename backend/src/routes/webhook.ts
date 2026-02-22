import express from 'express'
import Stripe from 'stripe'
import { prisma } from '../utils/prisma'
import { orderService } from '../services/orderService'
import { normalizeToBase, fromSmallestUnit } from '../utils/exchangeRates'
import { getGatewayCredentials } from '../utils/gatewayCredentials'

const router = express.Router()

async function getStripeClient(): Promise<Stripe> {
    const creds = await getGatewayCredentials('stripe')
    const secretKey = creds.secretKey || process.env.STRIPE_SECRET_KEY || ''
    return new Stripe(secretKey, { apiVersion: '2023-10-16' })
}

// Stripe webhook (no rate limiting or sanitization - Stripe handles security)
// This route MUST be mounted before global express.json() middleware
router.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature']!

    let event: Stripe.Event

    try {
        const stripeClient = await getStripeClient()
        event = stripeClient.webhooks.constructEvent(
            req.body,
            sig,
            process.env.STRIPE_WEBHOOK_SECRET!
        )
    } catch (err: any) {
        console.error('Webhook signature verification failed:', err.message)
        return res.status(400).send(`Webhook Error: ${err.message}`)
    }

    try {
        if (event.type === 'checkout.session.completed') {
            const session = event.data.object as Stripe.Checkout.Session

            if (session.metadata?.type === 'wallet_deposit' && session.metadata?.userId) {
                const userId = session.metadata.userId
                const sessionCurrency = session.currency?.toUpperCase() || 'MYR'
                const amountInSessionCurrency = fromSmallestUnit(session.amount_total || 0, sessionCurrency)

                // Normalize amount to configured base currency for storage
                const amountInBase = await normalizeToBase(amountInSessionCurrency, sessionCurrency)

                await prisma.$transaction(async (tx) => {
                    const wallet = await tx.wallet.findUnique({
                        where: { userId },
                    })

                    if (!wallet) {
                        throw new Error('Wallet not found')
                    }

                    await tx.wallet.update({
                        where: { userId },
                        data: {
                            balance: { increment: amountInBase },
                        },
                    })

                    await tx.transaction.create({
                        data: {
                            userId,
                            walletId: wallet.id,
                            type: 'deposit',
                            amount: amountInBase,
                            description: `Wallet deposit via Stripe (${amountInSessionCurrency} ${sessionCurrency})`,
                            stripePaymentId: session.payment_intent as string,
                        },
                    })
                })
            } else if (session.metadata?.type === 'order_payment' && session.metadata?.userId) {
                const userId = session.metadata.userId
                const orderData = JSON.parse(session.metadata.orderData || '{}')

                // Create order using shared service
                // This ensures consistant delivery logic with wallet purchases
                const { items } = orderData

                // Re-construct clean items array for service
                const cleanItems = items.map((item: any) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                    price: item.price
                }))

                await orderService.completeOrder({
                    buyerId: userId,
                    items: cleanItems,
                    paymentMethod: 'stripe',
                    stripePaymentId: session.payment_intent as string,
                    buyerContactEmail: orderData?.buyerContactEmail,
                    buyerWhatsapp: orderData?.buyerWhatsapp,
                })
            }
        }

        res.json({ received: true })
    } catch (error: any) {
        console.error('Webhook processing error:', error)
        res.status(500).json({ error: error.message })
    }
})

export default router
