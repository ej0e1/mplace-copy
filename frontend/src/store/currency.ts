import { create } from 'zustand'

/**
 * CURRENCY PRIORITY LOGIC:
 * 1. User-selected currency (persists in localStorage, survives page refresh)
 * 2. Admin-configured default currency (fetched from /api/config/public)
 * 3. Final fallback: MYR
 * 
 * IMPORTANT RULES:
 * - User selection persists on page refresh
 * - On logout, currency resets to admin default
 * - Fresh sessions (no localStorage) start with admin default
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
  isUserOverride: boolean
  isInitialized: boolean
  rates: Record<string, number>
  setCurrency: (currency: string) => void
  fetchPlatformDefault: () => Promise<void>
  resetToAdminDefault: () => void
  getAdminSymbol: () => string
  convertPrice: (amountInUSD: number) => string
}

const STORAGE_KEY = 'user-currency-preference'

const getInitialCurrency = (): { currency: string; isUserOverride: boolean } => {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        return { currency: saved, isUserOverride: true }
      }
    } catch { }
  }
  return { currency: 'MYR', isUserOverride: false }
}

const initialState = getInitialCurrency()

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  currency: 'MYR', // Default safe fallback
  adminDefault: 'MYR',
  isUserOverride: false, // Deprecated, always false
  isInitialized: false,
  rates: {}, // Store exchange rates

  setCurrency: (currency: string) => {
    // No-op: User cannot set currency anymore
    console.warn('User currency selection is disabled. Using platform default.')
  },

  fetchPlatformDefault: async () => {
    try {
      // Fetch platform config and rates in parallel
      const [configRes, ratesRes] = await Promise.all([
        fetch('/api/config/public'),
        fetch('/api/exchange-rates/rates')
      ])

      let adminCurrency = 'MYR'
      let rates = {}

      if (configRes.ok) {
        const data = await configRes.json()
        adminCurrency = data.defaultCurrency || 'MYR'
      }

      if (ratesRes.ok) {
        const data = await ratesRes.json()
        rates = data.rates || {}
      }

      // Always enforce admin currency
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

  resetToAdminDefault: () => {
    // No-op: Always using admin default
  },

  getAdminSymbol: () => {
    const { currency } = get()
    return getCurrencySymbol(currency)
  },

  convertPrice: (amountInUSD: number) => {
    const { currency, rates } = get()

    // Safety check for invalid input
    if (typeof amountInUSD !== 'number' || isNaN(amountInUSD)) {
      return formatCurrencyFromLib(0, currency)
    }

    // If target is USD, no conversion needed (assuming base is USD)
    if (currency === 'USD') {
      return formatCurrencyFromLib(amountInUSD, 'USD')
    }

    // Get rate for target currency
    // Note: We assume rates are based on USD. 
    // If rates are missing, fallback to 1:1 conversion (re-denomination behavior as fail-safe)
    // but log a warning if we are in dev mode.
    const rate = rates[currency]

    if (!rate) {
      // Fallback: Display as requested currency but without conversion (1 USD = 1 TargetUnit)
      // This is the "old" behavior, which acts as a safety net if rates fail.
      return formatCurrencyFromLib(amountInUSD, currency)
    }

    const convertedAmount = amountInUSD * rate
    return formatCurrencyFromLib(convertedAmount, currency)
  }
}))

// Helper to use the lib's formatting without importing cyclic dependency loops if possible.
// We import it here to use inside the store method.
import { formatCurrency as formatCurrencyFromLib } from '@/src/lib/currency'
