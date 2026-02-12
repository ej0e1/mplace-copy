'use client'

// Force dynamic rendering to prevent caching of wallet/financial data (security critical)
// export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { loadStripe } from '@stripe/stripe-js'
import { CreditCardIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '')

export default function WalletPage() {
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

  useEffect(() => {
    if (!isHydrated) return
    if (!user) {
      router.push('/login')
      return
    }
    fetchWallet()
  }, [user, isHydrated, router])

  const fetchWallet = async () => {
    try {
      const res = await api.get('/wallet/balance')
      setWallet(res.data)
    } catch (error) {
      console.error('Failed to fetch wallet:', error)
    }
  }

  const handleAddFunds = async (e: React.FormEvent) => {
    e.preventDefault()
    if (parseFloat(amount) < 1) {
      snackbar.warning(`Minimum amount is ${adminSymbol}1`)
      return
    }

    setLoading(true)
    try {
      const res = await api.post('/stripe/create-checkout', {
        amount: parseFloat(amount),
      })

      const stripe = await stripePromise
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
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to create checkout')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-6 sm:mb-8">Add Funds to Wallet</h1>

        <div className="glass rounded-2xl p-4 sm:p-6 mb-6 border border-card-border">
          <h2 className="text-lg sm:text-xl font-semibold mb-4">Current Balance</h2>
          <p className="text-3xl sm:text-4xl font-bold text-accent-cyan">
            {convertPrice(Number(wallet?.balance || 0))}
          </p>
        </div>

        <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
          <h2 className="text-xl font-semibold mb-4">Add Funds</h2>
          <form
            method="POST"
            action="/api/stripe/create-checkout"
            onSubmit={handleAddFunds}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Amount ({adminDefault})</label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                required
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 text-black font-semibold py-3 rounded-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <CreditCardIcon className="w-5 h-5" />
              {loading ? 'Processing...' : 'Add Funds with Stripe'}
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
