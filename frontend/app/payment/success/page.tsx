'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { formatCurrency } from '@/src/lib/currency'
import {
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'

interface PaymentStatus {
  orderId: string
  payment_status: 'paid' | 'pending' | 'failed'
  paid_at: string | null
  totalAmountMYR: number
}

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams()
  const { user, isHydrated } = useAuthStore((s) => ({ user: s.user, isHydrated: s.isHydrated }))
  const { currency } = useCurrencyStore()

  const [status, setStatus] = useState<PaymentStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pollCount, setPollCount] = useState(0)

  const orderId = searchParams.get('order_id') || ''

  // Never trust query params for payment status — always verify from DB
  useEffect(() => {
    if (!orderId || !isHydrated || !user) return

    const fetchStatus = async () => {
      try {
        const res = await api.get(`/payment/senangpay/checkout/${encodeURIComponent(orderId)}/status`)
        setStatus(res.data)

        // If still pending and we haven't polled too many times, retry
        if (res.data.payment_status === 'pending' && pollCount < 10) {
          setTimeout(() => setPollCount((c) => c + 1), 3000)
        }
      } catch (err: any) {
        setError(err.response?.data?.error || 'Failed to verify payment status')
      } finally {
        setLoading(false)
      }
    }

    fetchStatus()
  }, [orderId, user, isHydrated, pollCount])

  // Loading / skeleton
  if (loading || !isHydrated) {
    return (
      <div className="min-h-screen bg-background text-white relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 py-16 max-w-2xl">
          <div className="glass rounded-2xl border border-card-border p-8 text-center animate-pulse space-y-4">
            <div className="w-16 h-16 mx-auto bg-white/5 rounded-full" />
            <div className="h-8 w-64 mx-auto bg-white/5 rounded" />
            <div className="h-4 w-48 mx-auto bg-white/5 rounded" />
          </div>
        </div>
      </div>
    )
  }

  // Error loading status
  if (error && !status) {
    return (
      <div className="min-h-screen bg-background text-white relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 py-16 max-w-2xl">
          <div className="glass rounded-2xl border border-red-500/30 p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
              <XCircleIcon className="w-10 h-10 text-red-400" />
            </div>
            <h1 className="text-2xl font-bold mb-2 text-red-400">Verification Failed</h1>
            <p className="text-gray-400 mb-6">{error}</p>
            <Link href="/dashboard?tab=library" className="inline-block px-6 py-3 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold rounded-lg transition-all">
              Go to Dashboard
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Determine display based on DB-verified status
  const isPaid = status?.payment_status === 'paid'
  const isPending = status?.payment_status === 'pending'

  const config = isPaid
    ? {
      icon: <CheckCircleIcon className="w-12 h-12 text-green-400" />,
      bgAccent: 'bg-green-500/10 border-green-500/30',
      iconBg: 'bg-green-500/20',
      title: 'Payment Successful!',
      titleColor: 'text-green-400',
      subtitle: 'Your payment has been verified and confirmed.',
    }
    : isPending
      ? {
        icon: <ClockIcon className="w-12 h-12 text-yellow-400" />,
        bgAccent: 'bg-yellow-500/10 border-yellow-500/30',
        iconBg: 'bg-yellow-500/20',
        title: 'Payment Processing',
        titleColor: 'text-yellow-400',
        subtitle: 'We are verifying your payment. This may take a moment.',
      }
      : {
        icon: <XCircleIcon className="w-12 h-12 text-red-400" />,
        bgAccent: 'bg-red-500/10 border-red-500/30',
        iconBg: 'bg-red-500/20',
        title: 'Payment Failed',
        titleColor: 'text-red-400',
        subtitle: 'Your payment was not successful. Please try again.',
      }

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <div className={`glass rounded-2xl border overflow-hidden ${config.bgAccent}`}>
          {/* Status Header */}
          <div className="p-8 text-center">
            <div className={`w-20 h-20 mx-auto mb-5 rounded-full flex items-center justify-center ${config.iconBg}`}>
              {config.icon}
            </div>
            <h1 className={`text-3xl font-bold mb-3 ${config.titleColor}`}>{config.title}</h1>
            <p className="text-gray-400">{config.subtitle}</p>

            {isPending && pollCount < 10 && (
              <div className="mt-4 flex items-center justify-center gap-2 text-yellow-400">
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span className="text-sm">Checking status...</span>
              </div>
            )}
          </div>

          {/* Details */}
          <div className="px-8 pb-8 space-y-4">
            {/* Order Info */}
            <div className="glass rounded-xl border border-card-border p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Order Reference</span>
                <code className="bg-black/30 px-2 py-0.5 rounded font-mono text-xs">{orderId}</code>
              </div>
              {status?.totalAmountMYR && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Amount</span>
                  <span className="font-semibold text-accent-cyan">{formatCurrency(status.totalAmountMYR, currency)}</span>
                </div>
              )}
              {status?.paid_at && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Paid At</span>
                  <span className="text-gray-300">{new Date(status.paid_at).toLocaleString()}</span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {isPaid ? (
                <>
                  <Link
                    href="/dashboard?tab=library"
                    className="flex-1 py-3 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold rounded-xl text-center transition-all"
                  >
                    View in Library
                  </Link>
                  <Link
                    href="/"
                    className="flex-1 py-3 border border-card-border rounded-xl text-center hover:bg-card transition-all"
                  >
                    Continue Shopping
                  </Link>
                </>
              ) : isPending ? (
                <Link
                  href="/dashboard?tab=library"
                  className="flex-1 py-3 bg-yellow-500 hover:bg-yellow-600 text-black font-semibold rounded-xl text-center transition-all"
                >
                  Check Order Status
                </Link>
              ) : (
                <>
                  <Link
                    href={`/checkout/${orderId}`}
                    className="flex-1 py-3 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold rounded-xl text-center transition-all"
                  >
                    Try Again
                  </Link>
                  <Link
                    href="/"
                    className="flex-1 py-3 border border-card-border rounded-xl text-center hover:bg-card transition-all"
                  >
                    Back to Home
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
