import { create } from 'zustand'
import api from '@/src/lib/api'

/**
 * PLATFORM CURRENCY LOGIC:
 * - Admin-configured default currency is the single source of truth.
 * - No user or seller overrides are allowed.
 * - Fallback is USD if config is unavailable.
 */

// Currency symbol mapping
export const CURRENCY_SYMBOLS: Record<string, string> = {
  MYR: 'RM',
  USD: '$',
  SGD: 'S$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
  CAD: 'C$',
  CNY: '¥',
  HKD: 'HK$',
  INR: '₹',
  THB: '฿',
  IDR: 'Rp',
  PHP: '₱',
}

export const getCurrencySymbol = (code: string): string => {
  return CURRENCY_SYMBOLS[code] || code
}

interface CurrencyState {
  currency: string
  adminDefault: string
  rates: Record<string, number>
  isInitialized: boolean
  setCurrency: (currency: string) => void
  fetchPlatformDefault: () => Promise<void>
  getAdminSymbol: () => string
  convertPrice: (amountInUSD: number) => string
  getConvertedAmount: (amountInUSD: number) => number
  convertToBase: (amountInCurrentCurrency: number) => number
}

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  currency: 'USD',
  adminDefault: 'USD',
  rates: { USD: 1 },
  isInitialized: false,

  setCurrency: (currency: string) => {
    set({
      currency,
      adminDefault: currency,
      isInitialized: true,
    })
  },

  fetchPlatformDefault: async () => {
    try {
      // Parallelize config and rates fetching
      const [configRes, ratesRes] = await Promise.all([
        api.get('/config/public'),
        api.get('/exchange-rates/rates')
      ])

      const adminCurrency = configRes.data?.defaultCurrency || 'USD'
      const rates = ratesRes.data?.rates || { USD: 1 }

      set({
        currency: adminCurrency,
        adminDefault: adminCurrency,
        rates,
        isInitialized: true
      })
    } catch (error) {
      console.error('Failed to fetch platform default currency or rates:', error)
      set({ isInitialized: true })
    }
  },

  getAdminSymbol: () => {
    const { currency } = get()
    return getCurrencySymbol(currency)
  },

  convertPrice: (amountInUSD: number) => {
    const { currency, rates } = get()
    if (typeof amountInUSD !== 'number' || isNaN(amountInUSD)) {
      return formatCurrencyFromLib(0, currency)
    }

    // actual conversion: amountInUSD * rate[targetCurrency]
    const rate = rates[currency] || 1
    const convertedAmount = amountInUSD * rate

    return formatCurrencyFromLib(convertedAmount, currency)
  },

  getConvertedAmount: (amountInUSD: number) => {
    const { currency, rates } = get()
    const rate = rates[currency] || 1
    return amountInUSD * rate
  },

  convertToBase: (amountInCurrentCurrency: number) => {
    const { currency, rates } = get()
    const rate = rates[currency] || 1
    // normalize: amount / rate
    return amountInCurrentCurrency / rate
  }
}))

// Helper to use the lib's formatting without importing cyclic dependency loops if possible.
// We import it here to use inside the store method.
import { formatCurrency as formatCurrencyFromLib } from '@/src/lib/currency'
