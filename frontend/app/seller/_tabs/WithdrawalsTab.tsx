'use client'

import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { BanknotesIcon, ClockIcon, CheckCircleIcon, XMarkIcon, WalletIcon, InformationCircleIcon } from '@heroicons/react/24/outline'
import { useAuthStore } from '@/src/store/auth'
import { useConfirm } from '@/src/hooks/useConfirm'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useCurrencyStore } from '@/src/store/currency'
import { formatCurrency } from '@/src/lib/currency'

export function WithdrawalsTab() {
  const MIN_WITHDRAWAL_AMOUNT = 20
  const snackbar = useSnackbar()
  const { user } = useAuthStore()
  const { confirmAction } = useConfirm()
  const { convertPrice, getConvertedAmount, currency, getAdminSymbol } = useCurrencyStore()
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [balance, setBalance] = useState<number>(0)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [dataLoading, setDataLoading] = useState(true)
  const availableBalance = Number(getConvertedAmount(balance).toFixed(2))

  useEffect(() => {
    const controller = new AbortController()

    Promise.allSettled([
      fetchWithdrawals(controller.signal),
      fetchBalance(controller.signal)
    ]).finally(() => {
      if (!controller.signal.aborted) {
        setDataLoading(false)
      }
    })

    return () => controller.abort()
  }, [])


  const fetchBalance = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/wallet/balance', { signal })
      if (!signal?.aborted) {
        setBalance(Number(res.data.balance))
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch balance:', error)
      }
    }
  }


  const fetchWithdrawals = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/withdrawals', { signal })
      if (!signal?.aborted) {
        setWithdrawals(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch withdrawals:', error)
      }
    }
  }


  const handleRequest = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    if (parseFloat(amount) < MIN_WITHDRAWAL_AMOUNT) {
      snackbar.error(`Minimum withdrawal amount is ${getAdminSymbol()}${MIN_WITHDRAWAL_AMOUNT}`)
      return
    }

    // 1. Check if bank details exist
    if (!user?.bankName || !user?.accountNumber || !user?.accountHolderName) {
      snackbar.error('Please complete your bank details in Settings before withdrawing.')
      return
    }

    // 2. Confirmation
    const result = await confirmAction({
      title: 'Confirm Withdrawal',
      description: `You are about to withdraw ${formatCurrency(Number(amount), currency)} to your ${user.bankName} account (${maskAccountNumber(user.accountNumber)}). Is this correct?`,
      confirmText: 'Confirm Withdrawal',
      cancelText: 'Cancel',
      variant: 'info'
    })

    if (!result.confirmed) return

    setLoading(true)
    try {
      await api.post('/withdrawals', { amount: parseFloat(amount) })
      setAmount('')
      fetchWithdrawals()
      fetchBalance() // Refresh balance after withdrawal request
      snackbar.success('Withdrawal requested')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to request withdrawal')
    } finally {
      setLoading(false)
    }
  }

  const maskAccountNumber = (num: string) => {
    if (!num) return ''
    if (num.length <= 4) return num
    return '**** ' + num.slice(-4)
  }

  if (dataLoading) {
    return (
      <div className="animate-slide-up space-y-6">
        <h2 className="text-3xl font-bold">Withdrawals</h2>
        <div className="glass rounded-2xl p-6 border-2 border-purple-800/50 animate-pulse">
          <div className="flex items-center justify-between">
            <div>
              <div className="h-4 w-28 bg-white/5 rounded mb-2"></div>
              <div className="h-10 w-32 bg-white/5 rounded mb-2"></div>
              <div className="h-3 w-64 bg-white/5 rounded"></div>
            </div>
            <div className="w-16 h-16 rounded-full bg-white/5"></div>
          </div>
        </div>
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse">
          <div className="h-6 w-40 bg-white/5 rounded mb-4"></div>
          <div className="h-12 w-full bg-white/5 rounded-lg mb-4"></div>
          <div className="h-12 w-full bg-white/5 rounded-lg"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up space-y-6">
      <h2 className="text-3xl font-bold">Withdrawals</h2>

      {/* Balance Display */}
      <div className="glass rounded-2xl p-6 border-2 border-purple-800/50 bg-gradient-to-br from-purple-950/50 to-purple-900/30">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-400 mb-2">Available Balance</p>
            <p className="text-3xl sm:text-4xl font-bold text-purple-400 mb-2">
              {convertPrice(balance)}
            </p>
            <p className="text-xs sm:text-sm text-gray-500">
              Funds from sales are automatically added to your wallet balance. You can withdraw any amount up to your available balance.
            </p>
          </div>
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center shadow-lg">
            <WalletIcon className="w-8 h-8 text-white" />
          </div>
        </div>
      </div>

      {/* Request Withdrawal Form */}
      <div className="glass rounded-2xl p-6 border border-card-border">
        <h3 className="text-xl font-semibold mb-4">Request Withdrawal</h3>

        {!user?.bankName || !user?.accountNumber || !user?.accountHolderName ? (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl mb-6">
            <p className="text-amber-400 text-sm flex items-center gap-2">
              <InformationCircleIcon className="w-5 h-5" />
              Please set up your bank details in Settings before you can withdraw funds.
            </p>
          </div>
        ) : (
          <div className="relative overflow-hidden p-5 bg-gradient-to-br from-white/10 to-white/5 border border-card-border rounded-2xl mb-6 shadow-xl text-white">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <BanknotesIcon className="w-16 h-16 text-purple-400" />
            </div>
            <p className="text-[10px] font-bold text-purple-400 uppercase tracking-[0.2em] mb-3">Bank Details</p>
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                  <BanknotesIcon className="w-4 h-4 text-purple-400" />
                </div>
                <p className="font-bold text-white text-lg">{user.bankName}</p>
              </div>

              <div className="space-y-1.5 pl-10">
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider">Account Number</p>
                  <p className="font-mono text-sm text-gray-300 tracking-wider">
                    {maskAccountNumber(user.accountNumber)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider">Account Holder</p>
                  <p className="text-sm font-semibold text-gray-200">{user.accountHolderName}</p>
                </div>
              </div>
            </div>
          </div>
        )}
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Withdrawal Amount</label>
            <div className="flex gap-4">
              <input
                type="number"
                step="0.01"
                min={MIN_WITHDRAWAL_AMOUNT}
                max={availableBalance}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Max: ${convertPrice(balance)}`}
                required
                className="flex-1 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
              <button
                type="button"
                onClick={() => setAmount(availableBalance.toFixed(2))}
                className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg font-medium transition-all text-sm"
              >
                Max
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Minimum {getAdminSymbol()}{MIN_WITHDRAWAL_AMOUNT}. You can withdraw up to {convertPrice(balance)}
            </p>
          </div>
          <button
            type="submit"
            disabled={loading || !amount || parseFloat(amount) > availableBalance || parseFloat(amount) < MIN_WITHDRAWAL_AMOUNT || !user?.bankName}
            className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Requesting...' : 'Request Withdrawal'}
          </button>
        </form>
      </div>

      <div className="space-y-3">
        {withdrawals.map((w) => (
          <div key={w.id} className="glass rounded-xl p-4 flex justify-between items-center border border-card-border">
            <div>
              <p className="font-semibold text-lg">{convertPrice(Number(w.amount))}</p>
              <p className="text-sm text-gray-400">
                {new Date(w.createdAt).toLocaleDateString()}
              </p>
            </div>
            <span className={`px-4 py-2 rounded-lg text-sm font-medium ${w.status === 'completed' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
              w.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                'bg-red-500/20 text-red-400 border border-red-500/30'
              }`}>
              {w.status}
            </span>
          </div>
        ))}
      </div>
    </div >
  )
}
