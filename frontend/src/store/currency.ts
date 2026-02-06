import { create } from 'zustand'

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
  isInitialized: boolean
  setCurrency: (currency: string) => void
  fetchPlatformDefault: () => Promise<void>
  getAdminSymbol: () => string
  convertPrice: (amountInPlatformCurrency: number) => string
}

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  currency: 'USD', // Safe fallback if config is unavailable
  adminDefault: 'USD',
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
      const configRes = await fetch('/api/config/public')
      let adminCurrency = 'USD'

      if (configRes.ok) {
        const data = await configRes.json()
        adminCurrency = data.defaultCurrency || 'USD'
      }

      // Always enforce admin currency
      set({
        currency: adminCurrency,
        adminDefault: adminCurrency,
        isInitialized: true
      })
    } catch (error) {
      console.error('Failed to fetch platform default currency:', error)
      set({ isInitialized: true })
    }
  },

  getAdminSymbol: () => {
    const { currency } = get()
    return getCurrencySymbol(currency)
  },

  convertPrice: (amountInPlatformCurrency: number) => {
    const { currency } = get()
    if (typeof amountInPlatformCurrency !== 'number' || isNaN(amountInPlatformCurrency)) {
      return formatCurrencyFromLib(0, currency)
    }
    return formatCurrencyFromLib(amountInPlatformCurrency, currency)
  }
}))

// Helper to use the lib's formatting without importing cyclic dependency loops if possible.
// We import it here to use inside the store method.
import { formatCurrency as formatCurrencyFromLib } from '@/src/lib/currency'
