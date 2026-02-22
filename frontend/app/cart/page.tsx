'use client'

// Force dynamic rendering to prevent caching of user-specific cart data
// export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { loadStripe } from '@stripe/stripe-js'
import {
  TrashIcon,
  PlusIcon,
  MinusIcon,
  CreditCardIcon,
  WalletIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  XMarkIcon,
  BanknotesIcon
} from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useCartStore } from '@/src/store/cart'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '')

interface OrderSuccess {
  orders: any[]
  totalAmount: number
  items: {
    productTitle: string
    quantity: number
    price: number
    keys: string[]
    orderId?: string
  }[]
}

export default function CartPage() {
  const snackbar = useSnackbar()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isHydrated } = useAuthStore((state) => ({
    user: state.user,
    isHydrated: state.isHydrated,
  }))
  const { items, removeItem, updateQuantity, clearCart, getTotal } = useCartStore()
  const { convertPrice } = useCurrencyStore()
  const [wallet, setWallet] = useState<any>(null)
  const [validatedItems, setValidatedItems] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [pageLoading, setPageLoading] = useState(true)
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'stripe' | 'toyyibpay' | 'senangpay'>('wallet')
  const [orderSuccess, setOrderSuccess] = useState<OrderSuccess | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [enabledGateways, setEnabledGateways] = useState<string[]>([])
  const [buyerContactEmail, setBuyerContactEmail] = useState('')
  const [buyerWhatsapp, setBuyerWhatsapp] = useState('')
  const [savingPostPaymentContact, setSavingPostPaymentContact] = useState(false)

  const requireBuyerEmailBefore = validatedItems.some((item) => item?.product?.requireEmail && !item?.product?.requireContactAfterPayment)
  const requireBuyerWhatsappBefore = validatedItems.some((item) => item?.product?.requireWhatsapp && !item?.product?.requireContactAfterPayment)
  const requireBuyerEmailAfter = validatedItems.some((item) => item?.product?.requireEmail && item?.product?.requireContactAfterPayment)
  const requireBuyerWhatsappAfter = validatedItems.some((item) => item?.product?.requireWhatsapp && item?.product?.requireContactAfterPayment)
  const checkoutInstructionMessages: string[] = Array.from(new Set(
    validatedItems
      .map((item) => item?.product?.contactInstruction)
      .filter((msg): msg is string => typeof msg === 'string' && msg.trim().length > 0)
  ))

  const loadSenangPayOrderSummary = async (orderId: string) => {
    try {
      const res = await api.get(`/payment/senangpay/order/${encodeURIComponent(orderId)}/summary`)
      setOrderSuccess({
        orders: res.data.orders || [],
        totalAmount: Number(res.data.totalAmount || 0),
        items: Array.isArray(res.data.items) ? res.data.items : [],
      })
      clearCart()
      // Keep clean URL while preserving the success UI state
      router.replace('/cart')
    } catch (error: any) {
      const msg = error.response?.data?.error || 'Payment successful. Your order is being prepared.'
      setErrorMessage(msg)
      router.replace('/cart')
    }
  }

  // Skeleton Components
  const CartItemSkeleton = () => (
    <div className="glass rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row gap-4 border border-card-border animate-pulse">
      <div className="w-full sm:w-24 h-48 sm:h-24 bg-white/5 rounded-xl"></div>
      <div className="flex-1 space-y-3">
        <div className="h-6 w-3/4 bg-white/5 rounded"></div>
        <div className="h-4 w-1/4 bg-white/5 rounded"></div>
        <div className="h-8 w-32 bg-white/5 rounded-lg mt-2"></div>
      </div>
      <div className="text-right">
        <div className="h-6 w-20 bg-white/5 rounded ml-auto"></div>
      </div>
    </div>
  )

  const CartSummarySkeleton = () => (
    <div className="glass rounded-2xl p-6 border border-card-border animate-pulse space-y-6">
      <div className="h-6 w-32 bg-white/5 rounded"></div>
      <div className="p-4 bg-white/5 rounded-xl border border-card-border space-y-2">
        <div className="h-4 w-24 bg-white/5 rounded"></div>
        <div className="h-8 w-32 bg-white/5 rounded"></div>
      </div>
      <div className="space-y-4 pt-4 border-t border-card-border">
        <div className="flex justify-between">
          <div className="h-4 w-16 bg-white/5 rounded"></div>
          <div className="h-4 w-16 bg-white/5 rounded"></div>
        </div>
        <div className="flex justify-between pt-2">
          <div className="h-6 w-16 bg-white/5 rounded"></div>
          <div className="h-6 w-24 bg-white/5 rounded"></div>
        </div>
      </div>
      <div className="space-y-3 pt-4">
        <div className="h-4 w-32 bg-white/5 rounded"></div>
        <div className="h-12 w-full bg-white/5 rounded-lg"></div>
        <div className="h-12 w-full bg-white/5 rounded-lg"></div>
      </div>
      <div className="h-12 w-full bg-white/5 rounded-lg mt-4"></div>
    </div>
  )

  // Handle canceled Stripe payment or ToyyibPay return
  useEffect(() => {
    const canceled = searchParams.get('canceled')
    const toyyibpayReturn = searchParams.get('toyyibpay')
    const toyyibpayStatus = searchParams.get('status_id')
    const senangpayReturn = searchParams.get('senangpay')
    const senangpayStatus = searchParams.get('status_id')
    const senangpayOrderId = searchParams.get('order_id')

    if (canceled === 'true') {
      setErrorMessage('Payment was cancelled. Your cart items are still available.')
      router.replace('/cart')
    }

    // Handle ToyyibPay return
    if (toyyibpayReturn === 'return') {
      if (toyyibpayStatus === '1') {
        // Payment successful - redirect to library to see order
        // Note: Order completion happens via callback, not return URL
        router.replace('/dashboard?tab=library&payment=success')
      } else if (toyyibpayStatus === '3') {
        setErrorMessage('Payment failed. Please try again.')
        router.replace('/cart')
      } else {
        // Pending or unknown - just clear params
        router.replace('/cart')
      }
    }

    // Handle SenangPay return
    if (senangpayReturn === 'return') {
      if (senangpayStatus === '1' || senangpayStatus === 'success' || senangpayStatus === 'paid') {
        if (senangpayOrderId) {
          void loadSenangPayOrderSummary(senangpayOrderId)
        } else {
          setErrorMessage('Payment was successful. Please refresh to see your order details.')
          router.replace('/cart')
        }
      } else {
        setErrorMessage('Payment failed or cancelled. Please try again.')
        router.replace('/cart')
      }
    }
  }, [searchParams])

  useEffect(() => {
    if (!isHydrated) return
    if (!user) {
      router.push('/login')
    }
  }, [user?.id, isHydrated, router])

  useEffect(() => {
    if (user?.email) {
      setBuyerContactEmail((prev) => prev || user.email)
    }
  }, [user?.email])

  const fetchEnabledGateways = async () => {
    try {
      const res = await api.get('/payment-gateways/enabled')
      const names = res.data.map((gw: any) => gw.gatewayName)
      setEnabledGateways(names)
      // If currently selected method is no longer available, fallback to wallet
      if (['stripe', 'toyyibpay', 'senangpay'].includes(paymentMethod) && !names.includes(paymentMethod)) {
        setPaymentMethod('wallet')
      }
    } catch (error) {
      console.error('Failed to fetch enabled gateways:', error)
      // Fallback: show all gateways if the endpoint fails
      setEnabledGateways(['stripe', 'toyyibpay', 'senangpay'])
    }
  }

  useEffect(() => {
    const initializePage = async () => {
      if (user) {
        // Minimum loading duration of 300ms to avoid flicker
        const minLoading = new Promise(resolve => setTimeout(resolve, 300))
        try {
          await Promise.all([
            fetchWallet(),
            validateCart(),
            fetchEnabledGateways(),
            minLoading
          ])
        } finally {
          setPageLoading(false)
        }
      } else if (isHydrated) {
        setPageLoading(false)
      }
    }
    initializePage()
  }, [items, user, isHydrated])

  // Prices are stored and displayed in the platform currency.

  const fetchWallet = async () => {
    try {
      const res = await api.get('/wallet/balance')
      setWallet(res.data)
    } catch (error) {
      console.error('Failed to fetch wallet:', error)
    }
  }

  const validateCart = async () => {
    if (items.length === 0) {
      setValidatedItems([])
      return
    }

    try {
      const res = await api.post('/cart/validate', {
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      })
      setValidatedItems(res.data.items)
    } catch (error) {
      console.error('Failed to validate cart:', error)
    }
  }

  const handleCheckout = async () => {
    if (validatedItems.some((item) => !item.valid)) {
      snackbar.error('Some items are invalid. Please review your cart.')
      return
    }

    const normalizedEmail = buyerContactEmail.trim()
    const normalizedWhatsapp = buyerWhatsapp.trim()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const e164Regex = /^\+[1-9]\d{7,14}$/

    if (requireBuyerEmailBefore) {
      if (!normalizedEmail) {
        snackbar.error('Seller requires your email to complete checkout')
        return
      }
      if (!emailRegex.test(normalizedEmail)) {
        snackbar.error('Please enter a valid email address')
        return
      }
    } else if (normalizedEmail && !emailRegex.test(normalizedEmail)) {
      snackbar.error('Please enter a valid email address')
      return
    }

    if (requireBuyerWhatsappBefore) {
      if (!normalizedWhatsapp) {
        snackbar.error('Seller requires your WhatsApp number to complete checkout')
        return
      }
      if (!e164Regex.test(normalizedWhatsapp)) {
        snackbar.error('Enter WhatsApp in E.164 format (e.g. +60123456789)')
        return
      }
    } else if (normalizedWhatsapp && !e164Regex.test(normalizedWhatsapp)) {
      snackbar.error('Enter WhatsApp in E.164 format (e.g. +60123456789)')
      return
    }

    setLoading(true)

    try {
      if (paymentMethod === 'wallet') {
        const total = getTotal()
        if (wallet && Number(wallet.balance) < total) {
          snackbar.error('Insufficient wallet balance')
          setLoading(false)
          return
        }

        const cartItems = items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          productTitle: item.product?.title || 'Unknown Product',
          price: Number(item.product?.price || 0),
        }))

        const res = await api.post('/orders', {
          items: cartItems.map(i => ({ productId: i.productId, quantity: i.quantity })),
          paymentMethod: 'wallet',
          buyerContactEmail: normalizedEmail || undefined,
          buyerWhatsapp: normalizedWhatsapp || undefined,
        })

        // Fetch the order details to get the keys
        const orderData = res.data
        const orderItems: OrderSuccess['items'] = []

        // Get keys for each order
        for (const order of orderData) {
          for (const item of order.items) {
            orderItems.push({
              productTitle: item.product?.title || cartItems.find(c => c.productId === item.productId)?.productTitle || 'Product',
              quantity: item.quantity,
              price: Number(item.price),
              keys: item.keys?.map((k: any) => k.keyValue) || [],
              orderId: order.id,
            })
          }
        }

        setOrderSuccess({
          orders: orderData,
          totalAmount: total,
          items: orderItems,
        })

        clearCart()
      } else if (paymentMethod === 'stripe') {
        const total = getTotal()
        const stripe = await stripePromise
        if (!stripe) {
          snackbar.error('Payment system not available')
          setLoading(false)
          return
        }

        const res = await api.post('/stripe/create-order-checkout', {
          orderData: {
            items: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
            buyerContactEmail: normalizedEmail || undefined,
            buyerWhatsapp: normalizedWhatsapp || undefined,
          },
        })

        const { error } = await stripe.redirectToCheckout({
          sessionId: res.data.sessionId,
        })

        if (error) {
          snackbar.error(error.message || 'Payment failed')
        }
      } else if (paymentMethod === 'toyyibpay') {
        // ToyyibPay checkout
        const res = await api.post('/toyyibpay/create-bill', {
          orderData: {
            items: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
            buyerContactEmail: normalizedEmail || undefined,
            buyerWhatsapp: normalizedWhatsapp || undefined,
          },
        })

        if (res.data.paymentUrl) {
          // Redirect to ToyyibPay payment page
          window.location.href = res.data.paymentUrl
        } else {
          snackbar.error('Failed to create payment')
        }
      } else if (paymentMethod === 'senangpay') {
        const res = await api.post('/payment/senangpay/create-payment', {
          orderData: {
            items: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
            buyerContactEmail: normalizedEmail || undefined,
            buyerWhatsapp: normalizedWhatsapp || undefined,
          },
        })

        if (res.data.paymentUrl) {
          window.location.href = res.data.paymentUrl
        } else {
          snackbar.error('Failed to create SenangPay payment')
        }
      }
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Checkout failed')
    } finally {
      // Don't unset loading if redirecting
      if (paymentMethod !== 'toyyibpay' && paymentMethod !== 'senangpay') {
        setLoading(false)
      }
    }
  }

  const copyToClipboard = async (text: string) => {
    try {
      // Try modern clipboard API first
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        // Fallback for non-secure contexts (HTTP)
        const textArea = document.createElement('textarea')
        textArea.value = text
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        textArea.style.top = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        textArea.remove()
      }
      setCopiedKey(text)
      setTimeout(() => setCopiedKey(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
      snackbar.error('Could not copy automatically. Please copy manually from the key box.')
    }
  }

  const copyAllKeys = async () => {
    if (!orderSuccess) return
    const allKeys = orderSuccess.items.flatMap(item => item.keys).join('\n')
    await copyToClipboard(allKeys)
    setCopiedKey('all')
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const getOrderAfterPaymentRequirements = (order: any) => {
    const products = Array.isArray(order?.items)
      ? order.items
        .map((item: any) => item?.product)
        .filter((product: any) => product && product.requireContactAfterPayment)
      : []

    return {
      requireEmail: products.some((product: any) => product.requireEmail),
      requireWhatsapp: products.some((product: any) => product.requireWhatsapp),
      instructionMessages: Array.from(new Set(
        products
          .map((product: any) => product.contactInstruction)
          .filter((msg: any) => typeof msg === 'string' && msg.trim().length > 0)
      )) as string[],
    }
  }

  const submitPostPaymentContactInfo = async () => {
    if (!orderSuccess) return

    const email = buyerContactEmail.trim()
    const whatsapp = buyerWhatsapp.trim()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const e164Regex = /^\+[1-9]\d{7,14}$/

    const ordersRequiringContact = orderSuccess.orders.filter((order: any) => {
      const req = getOrderAfterPaymentRequirements(order)
      const missingEmail = req.requireEmail && !order.buyerContactEmail && !email
      const missingWhatsapp = req.requireWhatsapp && !order.buyerWhatsapp && !whatsapp
      return missingEmail || missingWhatsapp
    })

    if (ordersRequiringContact.length === 0) return

    if (ordersRequiringContact.some((order: any) => getOrderAfterPaymentRequirements(order).requireEmail) && !email) {
      snackbar.error('Please provide your email')
      return
    }
    if (ordersRequiringContact.some((order: any) => getOrderAfterPaymentRequirements(order).requireWhatsapp) && !whatsapp) {
      snackbar.error('Please provide your WhatsApp number')
      return
    }
    if (email && !emailRegex.test(email)) {
      snackbar.error('Please enter a valid email address')
      return
    }
    if (whatsapp && !e164Regex.test(whatsapp)) {
      snackbar.error('WhatsApp must be in E.164 format (e.g. +60123456789)')
      return
    }

    try {
      setSavingPostPaymentContact(true)
      await Promise.all(
        ordersRequiringContact.map((order: any) =>
          api.post(`/orders/${order.id}/contact-info`, {
            buyerContactEmail: email || undefined,
            buyerWhatsapp: whatsapp || undefined,
          })
        )
      )

      setOrderSuccess({
        ...orderSuccess,
        orders: orderSuccess.orders.map((order: any) =>
          ordersRequiringContact.some((target: any) => target.id === order.id)
            ? { ...order, buyerContactEmail: email || order.buyerContactEmail, buyerWhatsapp: whatsapp || order.buyerWhatsapp }
            : order
        ),
      })
      snackbar.success('Contact info saved for seller delivery')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to save contact info')
    } finally {
      setSavingPostPaymentContact(false)
    }
  }

  const total = getTotal()
  const canUseWallet = wallet && Number(wallet.balance) >= total

  // Success Modal
  if (orderSuccess) {
    const allKeys = orderSuccess.items.flatMap(item => item.keys)
    const hasManualDelivery = orderSuccess.orders.some((o: any) => o.status === 'pending_delivery')
    const afterPaymentOrderRequirements = orderSuccess.orders.map((order: any) => ({
      order,
      requirements: getOrderAfterPaymentRequirements(order),
    }))
    const needsPostPaymentContact = afterPaymentOrderRequirements.some(({ order, requirements }) =>
      (requirements.requireEmail && !order.buyerContactEmail) ||
      (requirements.requireWhatsapp && !order.buyerWhatsapp)
    )
    const requiresPostPaymentEmail = afterPaymentOrderRequirements.some(({ requirements }) => requirements.requireEmail)
    const requiresPostPaymentWhatsapp = afterPaymentOrderRequirements.some(({ requirements }) => requirements.requireWhatsapp)
    const afterPaymentInstructionMessages: string[] = Array.from(new Set(
      afterPaymentOrderRequirements.flatMap(({ requirements }) => requirements.instructionMessages)
    ))

    return (
      <div className="min-h-screen bg-background text-white relative z-10">
        <Navigation />

        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-3xl">
          <div className="glass rounded-2xl border border-card-border overflow-hidden">
            {/* Header */}
            <div className={`p-6 text-center border-b ${hasManualDelivery ? 'bg-yellow-500/10 border-yellow-500/30' : 'bg-green-500/10 border-green-500/30'}`}>
              <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${hasManualDelivery ? 'bg-yellow-500/20' : 'bg-green-500/20'}`}>
                {hasManualDelivery ? (
                  <svg className="w-10 h-10 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ) : (
                  <CheckCircleIcon className="w-10 h-10 text-green-400" />
                )}
              </div>
              <h1 className={`text-2xl font-bold mb-2 ${hasManualDelivery ? 'text-yellow-400' : 'text-green-400'}`}>
                {hasManualDelivery ? 'Order Placed!' : 'Order Successful!'}
              </h1>
              <p className="text-gray-400">
                {hasManualDelivery
                  ? 'Your order is pending manual delivery by the seller'
                  : 'Your purchase has been completed'}
              </p>
              {hasManualDelivery && (
                <p className="text-sm text-gray-500 mt-2 max-w-md mx-auto">
                  The seller will deliver your item shortly. You will see it in your Library once delivered.
                </p>
              )}
            </div>

            {/* Order Details */}
            <div className="p-6 space-y-6">
              {/* Order IDs */}
              {orderSuccess.orders && orderSuccess.orders.length > 0 && (
                <div className="p-4 bg-white/5 rounded-xl border border-card-border">
                  <p className="text-xs text-gray-400 mb-2">Order ID{orderSuccess.orders.length > 1 ? 's' : ''} (save for reference)</p>
                  <div className="space-y-2">
                    {orderSuccess.orders.map((order: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between">
                        <code className="font-mono text-sm text-white bg-black/30 px-3 py-1 rounded">
                          #{order.id}
                        </code>
                        <button
                          onClick={() => copyToClipboard(order.id)}
                          className="text-xs text-gray-400 hover:text-white transition-colors"
                        >
                          {copiedKey === order.id ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className="flex justify-between items-center py-4 border-b border-card-border">
                <span className="text-gray-400">Total Paid</span>
                <span className="text-2xl font-bold text-accent-cyan">
                  {convertPrice(orderSuccess.totalAmount)}
                </span>
              </div>

              {needsPostPaymentContact && (
                <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 space-y-3">
                  <p className="text-sm text-blue-100 font-medium">
                    Seller requires this information to deliver your product.
                  </p>
                  {afterPaymentInstructionMessages.map((message, idx) => (
                    <p key={idx} className="text-xs text-blue-200">Note: {message}</p>
                  ))}
                  {requiresPostPaymentEmail && (
                    <div>
                      <label className="block text-sm font-medium mb-2 text-gray-200">Buyer Email</label>
                      <input
                        type="email"
                        value={buyerContactEmail}
                        onChange={(e) => setBuyerContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2.5 bg-black/20 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                      />
                    </div>
                  )}
                  {requiresPostPaymentWhatsapp && (
                    <div>
                      <label className="block text-sm font-medium mb-2 text-gray-200">Buyer WhatsApp</label>
                      <input
                        type="tel"
                        value={buyerWhatsapp}
                        onChange={(e) => setBuyerWhatsapp(e.target.value)}
                        placeholder="+60123456789"
                        className="w-full px-3 py-2.5 bg-black/20 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                      />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={submitPostPaymentContactInfo}
                    disabled={savingPostPaymentContact}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent-cyan text-black font-semibold hover:bg-accent-cyan/90 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {savingPostPaymentContact ? 'Saving...' : 'Submit Contact Info'}
                  </button>
                </div>
              )}

              {/* Items with Keys */}
              <div className="space-y-4">
                <h3 className="font-semibold text-lg">Your Digital Products</h3>

                {orderSuccess.items.map((item, idx) => {
                  const isManual = item.keys.length === 0 // Heuristic: No keys implies manual/pending or out of stock
                  // Better: check if corresponds to a manual order status, but we don't have item-level status here easily
                  // We can rely on 'hasManualDelivery' context or just showing keys if present.

                  return (
                    <div key={idx} className="glass rounded-xl p-4 border border-card-border">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-medium">{item.productTitle}</h4>
                          <p className="text-sm text-gray-500 mb-2">Quantity: {item.quantity}</p>
                          {isManual ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              Manual Delivery
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                              </svg>
                              Instant Delivery
                            </span>
                          )}
                        </div>
                        <span className="text-accent-cyan font-medium">
                          {convertPrice(item.price * item.quantity)}
                        </span>
                      </div>

                      {item.keys.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-card-border">
                          <p className="text-xs text-gray-400 mb-2 uppercase tracking-wide">
                            Digital Keys ({item.keys.length})
                          </p>
                          <div className="space-y-2">
                            {item.keys.map((key, keyIdx) => (
                              <div
                                key={keyIdx}
                                className="flex items-center justify-between bg-black/30 p-3 rounded-lg border border-card-border group"
                              >
                                <code className="text-sm text-green-400 font-mono break-all flex-1 mr-2">
                                  {key}
                                </code>
                                <button
                                  onClick={() => copyToClipboard(key)}
                                  className="flex-shrink-0 p-2 hover:bg-white/10 rounded-lg transition-colors"
                                  title="Copy key"
                                >
                                  <ClipboardDocumentIcon className={`w-4 h-4 ${copiedKey === key ? 'text-green-400' : 'text-gray-400'}`} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Copy All Keys */}
              {allKeys.length > 0 && (
                <button
                  onClick={copyAllKeys}
                  className="w-full py-3 border border-card-border rounded-lg text-gray-300 hover:bg-card hover:text-white transition-all flex items-center justify-center gap-2"
                >
                  <ClipboardDocumentIcon className="w-5 h-5" />
                  {copiedKey === 'all' ? 'Copied!' : 'Copy All Keys'}
                </button>
              )}

              {/* Actions */}
              <div className="flex gap-4 pt-4">
                <Link
                  href="/dashboard?tab=library"
                  className={`flex-1 py-3 font-semibold rounded-lg text-center transition-all ${hasManualDelivery
                    ? 'bg-yellow-500 hover:bg-yellow-600 text-black'
                    : 'bg-accent-cyan hover:bg-accent-cyan/90 text-black'
                    }`}
                >
                  {hasManualDelivery ? 'View Order Status' : 'View in Library'}
                </Link>
                <Link
                  href="/"
                  className="flex-1 py-3 border border-card-border rounded-lg text-center hover:bg-card transition-all"
                >
                  Continue Shopping
                </Link>
              </div>

              {/* Report Issue Link */}
              <div className="text-center pt-4 border-t border-card-border mt-4">
                <p className="text-sm text-gray-500">
                  Having issues with your purchase?{' '}
                  <Link href="/dashboard?tab=library" className="text-red-400 hover:text-red-300 underline">
                    Report a problem
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-6 sm:mb-8">Shopping Cart</h1>

        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 flex items-center justify-between">
            <span>{errorMessage}</span>
            <button onClick={() => setErrorMessage(null)} className="hover:opacity-70">✕</button>
          </div>
        )}

        {pageLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            <div className="lg:col-span-2 space-y-4">
              {[1, 2].map((i) => <CartItemSkeleton key={i} />)}
            </div>
                    {(requireBuyerEmailAfter || requireBuyerWhatsappAfter) && (
                      <p className="text-xs text-gray-400 italic">Some listings will request this after payment.</p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {requireBuyerEmailBefore && (
                        <div className="group">
                          <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-blue-400 transition-colors">Buyer Email</label>
                          <input
                            type="email"
                            required
                            value={buyerContactEmail}
                            onChange={(e) => setBuyerContactEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-white placeholder-gray-600 transition-all"
                          />
                        </div>
                      )}
                      {requireBuyerWhatsappBefore && (
                        <div className="group">
                          <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-blue-400 transition-colors">Buyer WhatsApp</label>
                          <input
                            type="tel"
                            required
                            value={buyerWhatsapp}
                            onChange={(e) => setBuyerWhatsapp(e.target.value)}
                            placeholder="+60123456789"
                            className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-white placeholder-gray-600 transition-all"
                          />
                          <p className="text-xs text-gray-500 mt-1.5 ml-1">Include country code (E.164 format).</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            <div className="lg:col-span-1">
              <CartSummarySkeleton />
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-12 glass rounded-2xl border border-card-border">
            <p className="text-gray-400 mb-4 text-lg">Your cart is empty</p>
            <Link
              href="/"
              className="inline-block px-6 py-3 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold rounded-lg transition-all"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            <div className="lg:col-span-2 space-y-4">
              {items.map((item, index) => {
                const validated = validatedItems[index]
                return (
                  <div
                    key={item.productId}
                    className="glass rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row gap-4 border border-card-border"
                  >
                    {item.product?.imageUrl && (
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.title}
                        className="w-full sm:w-24 h-48 sm:h-24 object-cover rounded-xl"
                      />
                    )}
                    <div className="flex-1 w-full">
                      <h3 className="font-semibold text-lg mb-2">
                        {item.product?.title || 'Loading...'}
                      </h3>
                      <p className="text-gray-400 mb-2">
                        {convertPrice(Number(item.product?.price || 0))} each
                      </p>
                      {validated && !validated.valid && (
                        <p className="text-red-400 text-sm mb-2">
                          {validated.error}
                        </p>
                      )}
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-card-border flex items-center justify-center transition-colors"
                          >
                            <MinusIcon className="w-4 h-4" />
                          </button>
                          <span className="w-8 text-center">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-card-border flex items-center justify-center transition-colors"
                          >
                            <PlusIcon className="w-4 h-4" />
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(item.productId)}
                          className="text-red-400 hover:text-red-300 flex items-center gap-2"
                        >
                          <TrashIcon className="w-4 h-4" />
                          Remove
                        </button>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold">
                        {convertPrice(Number(item.product?.price || 0) * item.quantity)}
                      </p>
                    </div>
                  </div>
                )
              })}

              {/* Buyer Contact Information */}
              {(requireBuyerEmailBefore || requireBuyerWhatsappBefore) && (
                <div className="glass rounded-2xl border border-card-border overflow-hidden">
                  <div className="px-5 py-4 border-b border-card-border bg-gradient-to-r from-blue-500/10 to-transparent flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                      <svg className="w-4 h-4 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" /></svg>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Contact Information</h3>
                      <p className="text-xs text-gray-400">Required by seller to deliver your product</p>
                    </div>
                  </div>
                  <div className="p-5 space-y-4">
                    {checkoutInstructionMessages.length > 0 && (
                      <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-3">
                        {checkoutInstructionMessages.map((message, idx) => (
                          <p key={idx} className="text-xs text-blue-200">Note: {message}</p>
                        ))}
                      </div>
                    )}
                    {(requireBuyerEmailAfter || requireBuyerWhatsappAfter) && (
                      <p className="text-xs text-gray-400 italic">Some listings will request this after payment.</p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {requireBuyerEmailBefore && (
                        <div className="group">
                          <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-blue-400 transition-colors">Buyer Email</label>
                          <input
                            type="email"
                            required
                            value={buyerContactEmail}
                            onChange={(e) => setBuyerContactEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-white placeholder-gray-600 transition-all"
                          />
                        </div>
                      )}
                      {requireBuyerWhatsappBefore && (
                        <div className="group">
                          <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-blue-400 transition-colors">Buyer WhatsApp</label>
                          <input
                            type="tel"
                            required
                            value={buyerWhatsapp}
                            onChange={(e) => setBuyerWhatsapp(e.target.value)}
                            placeholder="+60123456789"
                            className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 text-white placeholder-gray-600 transition-all"
                          />
                          <p className="text-xs text-gray-500 mt-1.5 ml-1">Include country code (E.164 format).</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-1">
              <div className="glass rounded-2xl p-6 border border-card-border sticky top-4">
                <h2 className="text-xl font-semibold mb-6">Order Summary</h2>

                {wallet && (
                  <div className="mb-6 p-4 glass rounded-xl border border-card-border">
                    <p className="text-sm text-gray-400 mb-1">Wallet Balance</p>
                    <p className="text-2xl font-bold text-accent-cyan">
                      {convertPrice(Number(wallet.balance))}
                    </p>
                  </div>
                )}

                <div className="mb-6">
                  <div className="flex justify-between mb-2 text-gray-400">
                    <span>Subtotal</span>
                    <span>{convertPrice(total)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-xl pt-4 border-t border-card-border">
                    <span>Total</span>
                    <span className="text-accent-cyan">{convertPrice(total)}</span>
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium mb-3 text-gray-300">Payment Method</label>
                  <div className="space-y-3">
                    <label className="flex items-center gap-3 p-3 glass rounded-lg border border-card-border cursor-pointer hover:border-gray-500 transition-all">
                      <input
                        type="radio"
                        value="wallet"
                        checked={paymentMethod === 'wallet'}
                        onChange={(e) => setPaymentMethod(e.target.value as 'wallet')}
                        disabled={!canUseWallet}
                        className="w-4 h-4"
                      />
                      <WalletIcon className="w-5 h-5" />
                      <span className={!canUseWallet ? 'text-gray-500' : ''}>
                        Wallet {!canUseWallet && '(Insufficient balance)'}
                      </span>
                    </label>
                    {enabledGateways.includes('stripe') && (
                      <label className="flex items-center gap-3 p-3 glass rounded-lg border border-card-border cursor-pointer hover:border-gray-500 transition-all">
                        <input
                          type="radio"
                          value="stripe"
                          checked={paymentMethod === 'stripe'}
                          onChange={(e) => setPaymentMethod(e.target.value as 'stripe')}
                          className="w-4 h-4"
                        />
                        <CreditCardIcon className="w-5 h-5" />
                        <span>Stripe (Card)</span>
                      </label>
                    )}
                    {enabledGateways.includes('toyyibpay') && (
                      <label className="flex items-center gap-3 p-3 glass rounded-lg border border-card-border cursor-pointer hover:border-gray-500 transition-all">
                        <input
                          type="radio"
                          value="toyyibpay"
                          checked={paymentMethod === 'toyyibpay'}
                          onChange={(e) => setPaymentMethod(e.target.value as 'toyyibpay')}
                          className="w-4 h-4"
                        />
                        <BanknotesIcon className="w-5 h-5" />
                        <span>ToyyibPay (FPX)</span>
                      </label>
                    )}
                    {enabledGateways.includes('senangpay') && (
                      <label className="flex items-center gap-3 p-3 glass rounded-lg border border-card-border cursor-pointer hover:border-gray-500 transition-all">
                        <input
                          type="radio"
                          value="senangpay"
                          checked={paymentMethod === 'senangpay'}
                          onChange={(e) => setPaymentMethod(e.target.value as 'senangpay')}
                          className="w-4 h-4"
                        />
                        <BanknotesIcon className="w-5 h-5" />
                        <span>SenangPay (Online Banking)</span>
                      </label>
                    )}
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  disabled={loading || validatedItems.some((item) => !item.valid)}
                  className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:cursor-not-allowed text-black font-semibold py-3 rounded-lg transition-all disabled:opacity-50"
                >
                  {loading ? 'Processing...' : 'Checkout'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
