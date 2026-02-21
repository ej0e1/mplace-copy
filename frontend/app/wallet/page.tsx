'use client'

// Force dynamic rendering to prevent caching of wallet/financial data (security critical)
// export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { loadStripe } from '@stripe/stripe-js'
import { CreditCardIcon, XMarkIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import InlineSpinner from '@/src/components/InlineSpinner'

interface PublicGateway {
  key: 'stripe' | 'senangpay' | 'toyyibpay'
  label: string
  enabled: boolean
  publishableKey?: string
}

export default function WalletPage() {
  const MIN_TOPUP_AMOUNT = 1
  const snackbar = useSnackbar()
  const router = useRouter()
  const { user, isHydrated } = useAuthStore((state) => ({
    user: state.user,
    isHydrated: state.isHydrated,
  }))
  const { adminDefault, getAdminSymbol, convertPrice } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [wallet, setWallet] = useState<any>(null)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [gatewaysLoading, setGatewaysLoading] = useState(true)
  const [gateways, setGateways] = useState<PublicGateway[]>([])
  const [selectedGateway, setSelectedGateway] = useState<PublicGateway['key'] | ''>('stripe')
  const [stripePublicKey, setStripePublicKey] = useState(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '')

  useEffect(() => {
    if (!isHydrated) return
    if (!user) {
      router.push('/login')
      return
    }
    fetchWallet()
    fetchGateways()
  }, [user?.id, isHydrated, router])

  const fetchWallet = async () => {
    try {
      const res = await api.get('/wallet/balance')
      setWallet(res.data)
    } catch (error) {
      console.error('Failed to fetch wallet:', error)
    }
  }

  const fetchGateways = async () => {
    try {
      const res = await api.get('/payment-gateways')
      const allGateways = Array.isArray(res.data) ? res.data : []
      const normalized: PublicGateway[] = allGateways
        .filter((g: any) => ['stripe', 'senangpay', 'toyyibpay'].includes(g.key))
        .map((g: any) => ({
          key: g.key as PublicGateway['key'],
          label: g.label as string,
          enabled: Boolean(g.enabled),
          publishableKey: typeof g.publishableKey === 'string' ? g.publishableKey : '',
        }))

      setGateways(normalized)
      const stripeGateway = normalized.find((g) => g.key === 'stripe')
      if (stripeGateway?.publishableKey) {
        setStripePublicKey(stripeGateway.publishableKey)
      }
      const active = normalized.filter((g) => g.enabled)
      if (!active.find((g) => g.key === selectedGateway)) {
        setSelectedGateway(active[0]?.key || '')
      }
    } catch (error) {
      console.error('Failed to fetch payment gateways:', error)
      setGateways([])
      setSelectedGateway('')
    } finally {
      setGatewaysLoading(false)
    }
  }



  const handleAddFunds = async (e: React.FormEvent) => {
    e.preventDefault()
    if (parseFloat(amount) < MIN_TOPUP_AMOUNT) {
      snackbar.warning(`Minimum amount is ${adminSymbol}${MIN_TOPUP_AMOUNT}`)
      return
    }
    if (!selectedGateway) {
      snackbar.warning('Please select a payment method')
      return
    }

    setLoading(true)
    try {
      if (selectedGateway === 'stripe') {
        const key = stripePublicKey || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ''
        if (!key) {
          snackbar.error('Stripe publishable key is missing. Contact support.')
          return
        }

        const res = await api.post('/wallet/stripe/initiate', {
          amount: parseFloat(amount),
        })

        const stripe = await loadStripe(key)
        if (!stripe) {
          snackbar.error('Payment system not available')
          setLoading(false)
          return
        }

        const { error } = await stripe.redirectToCheckout({
          sessionId: res.data.sessionId,
        })

        if (error) {
          snackbar.error(error.message || 'Payment failed')
        }
        return
      }

      if (selectedGateway === 'senangpay') {
        const res = await api.post('/payment/senangpay/wallet-topup', {
          amount: parseFloat(amount),
        })
        if (res.data.paymentUrl) {
          window.location.href = res.data.paymentUrl
        } else {
          snackbar.error('Failed to get SenangPay payment URL')
        }
        return
      }
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to initiate payment')
    } finally {
      setLoading(false)
    }
  }

  const activeGateways = gateways.filter((g) => {
    if (!g.enabled) return false
    if (g.key === 'stripe') return Boolean(stripePublicKey || g.publishableKey)
    return true // SenangPay, ToyyibPay — no publishableKey needed
  })
  const selectedGatewayLabel = activeGateways.find((g) => g.key === selectedGateway)?.label || 'Selected Gateway'

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-2xl">
        <div className="mb-6 sm:mb-8 flex items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold">Add Funds to Wallet</h1>
          <button
            type="button"
            onClick={() => router.push('/dashboard')}
            aria-label="Back to dashboard"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-card-border bg-card/60 text-gray-300 hover:text-white hover:border-gray-500 transition-colors"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="glass rounded-2xl p-4 sm:p-6 mb-6 border border-card-border">
          <h2 className="text-lg sm:text-xl font-semibold mb-4">Current Balance</h2>
          <p className="text-3xl sm:text-4xl font-bold text-accent-cyan">
            {convertPrice(Number(wallet?.balance || 0))}
          </p>
        </div>

        <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
          <h2 className="text-xl font-semibold mb-4">Add Funds</h2>
          <form
            onSubmit={handleAddFunds}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Amount ({adminDefault})</label>
              <input
                type="number"
                step="0.01"
                min={MIN_TOPUP_AMOUNT}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                required
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Payment Method</label>
              {gatewaysLoading ? (
                <div className="space-y-2">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-12 rounded-lg bg-white/5 animate-pulse" />
                  ))}
                </div>
              ) : activeGateways.length === 0 ? (
                <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-300">
                  No wallet top-up method is available. Please enable a payment gateway in Admin settings.
                </div>
              ) : (
                <div className="space-y-2">
                  {activeGateways.map((gateway) => (
                    <label
                      key={gateway.key}
                      className="flex items-center gap-3 p-3 glass rounded-lg border border-card-border cursor-pointer hover:border-gray-500 transition-all"
                    >
                      <input
                        type="radio"
                        name="wallet-gateway"
                        value={gateway.key}
                        checked={selectedGateway === gateway.key}
                        onChange={(e) => setSelectedGateway(e.target.value as PublicGateway['key'])}
                        className="w-4 h-4"
                      />
                      <span>{gateway.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || activeGateways.length === 0 || !selectedGateway}
              className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 text-black font-semibold py-3 rounded-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <InlineSpinner className="text-black" /> : <CreditCardIcon className="w-5 h-5" />}
              {loading ? 'Processing...' : `Add Funds with ${selectedGatewayLabel}`}
            </button>
          </form>
        </div>

        {wallet?.transactions && wallet.transactions.length > 0 && (
          <div className="glass rounded-2xl p-6 mt-6 border border-card-border">
            <h2 className="text-xl font-semibold mb-4">Recent Transactions</h2>
            <div className="space-y-3">
              {wallet.transactions.map((tx: any) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between py-3 border-b border-purple-900/30 last:border-0"
                >
                  <div>
                    <p className="font-medium">{tx.description || tx.type}</p>
                    <p className="text-sm text-gray-400">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <p
                    className={`font-semibold ${Number(tx.amount) >= 0 ? 'text-green-400' : 'text-red-400'
                      }`}
                  >
                    {Number(tx.amount) >= 0 ? '+' : ''}
                    {convertPrice(Math.abs(Number(tx.amount)))}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
