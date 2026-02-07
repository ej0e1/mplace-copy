import { create } from 'zustand'
import api from '@/src/lib/api'
import { getExchangeRates } from '@/src/lib/exchangeRates'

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

// Hardcoded fallback rates (approximate, USD-based) used when API is unreachable
const FALLBACK_RATES: Record<string, number> = {
  USD: 1, MYR: 4.47, SGD: 1.34, EUR: 0.92, GBP: 0.79, JPY: 149.50,
  AUD: 1.53, CAD: 1.36, CNY: 7.24, HKD: 7.82, INR: 83.10, THB: 35.60,
  IDR: 15700, PHP: 56.20, KRW: 1330, VND: 24500,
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
      // 1. Fetch config (Critical, fast, own backend)
      // This should usually be fast as it's our own API
      const configRes = await api.get('/config/public')
      const adminCurrency = configRes.data?.defaultCurrency || 'USD'

      // Set initial state with config immediately
      // This allows the app to render with the correct currency symbol even if rates are pending
      set({
        currency: adminCurrency,
        adminDefault: adminCurrency,
        // Don't set isInitialized to true yet if you want to wait for rates, 
        // BUT for UX it's better to show content with 1:1 rates than nothing.
        // We'll set it to true to unblock the UI.
        isInitialized: true
      })

      // 2. Fetch rates (Non-critical, potentially slow, external API)
      // We don't await this to block the UI, but we trigger the update
      // We use a short timeout (2s) to fail fast if the external API is hanging
      getExchangeRates(2000).then((rates) => {
        if (Object.keys(rates).length > 0) {
          set({ rates })
        } else {
          // If API returns empty/fails, use hardcoded fallbacks
          console.warn('Exchange rates unavailable, using hardcoded fallbacks')
          set({ rates: FALLBACK_RATES })
        }
      }).catch((err) => {
        console.warn('Exchange rate background fetch failed:', err)
        set({ rates: FALLBACK_RATES })
      })

    } catch (error) {
      console.error('Failed to fetch platform default currency config:', error)
      // If even config fails, fallback to USD handling
      set({
        currency: 'USD',
        adminDefault: 'USD',
        rates: FALLBACK_RATES,
        isInitialized: true
      })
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
