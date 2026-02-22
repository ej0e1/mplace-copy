'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import { formatCurrency } from '@/src/lib/currency'
import {
    CreditCardIcon,
    ShieldCheckIcon,
    LockClosedIcon,
} from '@heroicons/react/24/outline'

interface OrderItem {
    productTitle: string
    imageUrl: string | null
    quantity: number
    price: number
}

interface CheckoutData {
    orderId: string
    senangpayOrderId: string | null
    status: string
    totalAmountMYR: number
    items: OrderItem[]
}

export default function CheckoutPage() {
    const params = useParams()
    const router = useRouter()
    const snackbar = useSnackbar()
    const { currency } = useCurrencyStore()
    const orderId = params.orderId as string
    const { user, isHydrated } = useAuthStore((s) => ({ user: s.user, isHydrated: s.isHydrated }))

    const [checkout, setCheckout] = useState<CheckoutData | null>(null)
    const [loading, setLoading] = useState(true)
    const [paying, setPaying] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [phone, setPhone] = useState('')

    // Redirect unauthenticated users
    useEffect(() => {
        if (isHydrated && !user) {
            router.push('/login')
        }
    }, [user, isHydrated, router])

    // Pre-fill from auth store
    useEffect(() => {
        if (user) {
            setName(`${user.firstName || ''} ${user.lastName || ''}`.trim())
            setEmail(user.email || '')
            setPhone((user as any).phoneNumber || '')
        }
    }, [user])

    // Fetch order details
    useEffect(() => {
        if (!orderId || !user) return
        const fetchOrder = async () => {
            try {
                setLoading(true)
                const res = await api.get(`/payment/senangpay/checkout/${encodeURIComponent(orderId)}`)
                setCheckout(res.data)
                if (res.data.status === 'paid') {
                    setError('This order has already been paid.')
                }
            } catch (err: any) {
                setError(err.response?.data?.error || 'Failed to load order details')
            } finally {
                setLoading(false)
            }
        }
        fetchOrder()
    }, [orderId, user])

    const handlePay = async () => {
        if (!name.trim()) { snackbar.error('Please enter your name'); return }
        if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { snackbar.error('Please enter a valid email'); return }
        if (!phone.trim()) { snackbar.error('Please enter your phone number'); return }

        setPaying(true)
        try {
            const res = await api.post('/payment/senangpay/checkout-pay', {
                orderId,
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim(),
            })
            if (res.data.paymentUrl) {
                window.location.href = res.data.paymentUrl
            } else {
                snackbar.error('Failed to create payment')
                setPaying(false)
            }
        } catch (err: any) {
            snackbar.error(err.response?.data?.error || 'Payment failed')
            setPaying(false)
        }
    }

    // Skeleton
    if (loading || !isHydrated) {
        return (
            <div className="min-h-screen bg-background text-white relative z-10">
                <Navigation />
                <div className="container mx-auto px-4 py-8 max-w-3xl">
                    <div className="glass rounded-2xl border border-card-border p-8 animate-pulse space-y-6">
                        <div className="h-8 w-48 bg-white/5 rounded" />
                        <div className="h-24 bg-white/5 rounded-xl" />
                        <div className="space-y-4">
                            <div className="h-12 bg-white/5 rounded-lg" />
                            <div className="h-12 bg-white/5 rounded-lg" />
                            <div className="h-12 bg-white/5 rounded-lg" />
                        </div>
                        <div className="h-14 bg-white/5 rounded-lg" />
                    </div>
                </div>
            </div>
        )
    }

    // Error state
    if (error && !checkout) {
        return (
            <div className="min-h-screen bg-background text-white relative z-10">
                <Navigation />
                <div className="container mx-auto px-4 py-16 max-w-2xl">
                    <div className="glass rounded-2xl border border-red-500/30 p-8 text-center">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
                            <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                        </div>
                        <h1 className="text-xl font-semibold mb-2 text-red-400">Order Not Found</h1>
                        <p className="text-gray-400 mb-6">{error}</p>
                        <Link href="/dashboard?tab=library" className="inline-block px-6 py-3 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold rounded-lg transition-all">
                            Go to Dashboard
                        </Link>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background text-white relative z-10">
            <Navigation />

            <div className="container mx-auto px-4 py-8 max-w-3xl">
                {/* Header */}
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                        <LockClosedIcon className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold">Secure Checkout</h1>
                        <p className="text-sm text-gray-400">Complete your payment securely</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Left: Form */}
                    <div className="lg:col-span-3 space-y-6">
                        {/* Already paid notice */}
                        {checkout?.status === 'paid' && (
                            <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-4 flex items-center gap-3">
                                <ShieldCheckIcon className="w-6 h-6 text-green-400 flex-shrink-0" />
                                <div>
                                    <p className="text-sm font-medium text-green-300">This order has already been paid</p>
                                    <Link href="/dashboard?tab=library" className="text-xs text-green-400 hover:underline">View in Library →</Link>
                                </div>
                            </div>
                        )}

                        {/* Customer Information */}
                        <div className="glass rounded-2xl border border-card-border overflow-hidden">
                            <div className="px-6 py-4 border-b border-card-border bg-gradient-to-r from-purple-500/10 to-transparent">
                                <h2 className="text-lg font-semibold">Customer Information</h2>
                            </div>
                            <div className="p-6 space-y-4">
                                <div className="group">
                                    <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-purple-400 transition-colors">Full Name</label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Your full name"
                                        disabled={checkout?.status === 'paid'}
                                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white placeholder-gray-600 transition-all disabled:opacity-50"
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="group">
                                        <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-purple-400 transition-colors">Email</label>
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="you@example.com"
                                            disabled={checkout?.status === 'paid'}
                                            className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white placeholder-gray-600 transition-all disabled:opacity-50"
                                        />
                                    </div>
                                    <div className="group">
                                        <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-purple-400 transition-colors">Phone</label>
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder="+60123456789"
                                            disabled={checkout?.status === 'paid'}
                                            className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white placeholder-gray-600 transition-all disabled:opacity-50"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div className="glass rounded-2xl border border-card-border overflow-hidden">
                            <div className="px-6 py-4 border-b border-card-border bg-gradient-to-r from-blue-500/10 to-transparent">
                                <h2 className="text-lg font-semibold">Payment Method</h2>
                            </div>
                            <div className="p-6">
                                <label className="flex items-center gap-4 p-4 rounded-xl border-2 border-purple-500/50 bg-purple-500/5 cursor-pointer">
                                    <input type="radio" checked readOnly className="w-5 h-5 accent-purple-500" />
                                    <CreditCardIcon className="w-6 h-6 text-purple-400" />
                                    <div>
                                        <p className="font-medium">FPX Online Banking</p>
                                        <p className="text-xs text-gray-400">Pay securely via SenangPay</p>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Right: Order Summary */}
                    <div className="lg:col-span-2">
                        <div className="glass rounded-2xl border border-card-border sticky top-4 overflow-hidden">
                            <div className="px-6 py-4 border-b border-card-border bg-gradient-to-r from-cyan-500/10 to-transparent">
                                <h2 className="text-lg font-semibold">Order Summary</h2>
                            </div>
                            <div className="p-6 space-y-4">
                                {/* Order ID */}
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-gray-400">Order ID</span>
                                    <code className="bg-black/30 px-2 py-1 rounded font-mono text-xs text-gray-300">{orderId?.substring(0, 12)}...</code>
                                </div>

                                {/* Items */}
                                {checkout?.items && checkout.items.length > 0 && (
                                    <div className="space-y-3 border-t border-card-border pt-4">
                                        {checkout.items.map((item, idx) => (
                                            <div key={idx} className="flex items-start gap-3">
                                                {item.imageUrl && (
                                                    <img src={item.imageUrl} alt={item.productTitle} className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                                                )}
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium truncate">{item.productTitle}</p>
                                                    <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Totals */}
                                <div className="border-t border-card-border pt-4 space-y-2">
                                    <div className="flex justify-between text-xl font-bold">
                                        <span>Total</span>
                                        <span className="text-accent-cyan">{formatCurrency(checkout?.totalAmountMYR || 0, currency)}</span>
                                    </div>
                                </div>

                                {/* Pay Button */}
                                <button
                                    type="button"
                                    onClick={handlePay}
                                    disabled={paying || checkout?.status === 'paid'}
                                    className="w-full mt-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-xl transition-all shadow-lg shadow-purple-500/20 hover:shadow-purple-500/30 disabled:shadow-none flex items-center justify-center gap-2"
                                >
                                    {paying ? (
                                        <>
                                            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                            </svg>
                                            Redirecting to Payment...
                                        </>
                                    ) : checkout?.status === 'paid' ? (
                                        'Already Paid'
                                    ) : (
                                        <>
                                            <LockClosedIcon className="w-5 h-5" />
                                            Pay Now — {formatCurrency(checkout?.totalAmountMYR || 0, currency)}
                                        </>
                                    )}
                                </button>

                                {/* Security badge */}
                                <div className="flex items-center justify-center gap-2 pt-2">
                                    <ShieldCheckIcon className="w-4 h-4 text-green-500" />
                                    <p className="text-xs text-gray-500">Encrypted & secured by SenangPay</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
