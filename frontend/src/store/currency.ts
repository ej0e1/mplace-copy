import { create } from 'zustand'
import { fetchPublicConfig } from '@/src/lib/publicConfig'
import type { PublicConfig } from '@/src/lib/publicConfig'

/**
 * PLATFORM CURRENCY LOGIC:
 * - Admin-configured default currency is the single source of truth.
 * - No user or seller overrides are allowed.
 * - Values are hydrated from server config only.
 */
function normalizeCurrencyCode(code?: string): string {
  return (code || '').trim().toUpperCase()
}

interface CurrencyState {
  currency: string
  adminDefault: string
  rates: Record<string, number>
  isInitialized: boolean
  applyPublicConfig: (config: PublicConfig | null | undefined) => void
  fetchPlatformDefault: (force?: boolean) => Promise<void>
  getAdminSymbol: () => string
  convertPrice: (amountInBase: number) => string
  getConvertedAmount: (amountInBase: number) => number
  convertToBase: (amountInCurrentCurrency: number) => number
}

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  currency: '',
  adminDefault: '',
  rates: {},
  isInitialized: false,

  applyPublicConfig: (config) => {
    const adminCurrency = normalizeCurrencyCode(config?.defaultCurrency)
    if (!adminCurrency) return
    const serverRates = config?.exchangeRates || {}
    set({
      currency: adminCurrency,
      adminDefault: adminCurrency,
      rates: serverRates,
      isInitialized: true,
    })
  },

  fetchPlatformDefault: async (force = false) => {
    try {
      const config = await fetchPublicConfig(force)
      const adminCurrency = normalizeCurrencyCode(config.defaultCurrency)
      if (!adminCurrency) {
        throw new Error('Platform currency is not configured')
      }
      const serverRates = config.exchangeRates || {}

      // Set initial state with config and rates from server
      set({
        currency: adminCurrency,
        adminDefault: adminCurrency,
        rates: serverRates,
        isInitialized: true
      })

    } catch (error) {
      console.error('Failed to fetch platform default currency config:', error)
      set({
        currency: '',
        adminDefault: '',
        rates: {},
        isInitialized: true
      })
    }
  },

  getAdminSymbol: () => {
    const { currency } = get()
    return getCurrencySymbol(currency || '') || currency || ''
  },

  convertPrice: (amountInBase: number) => {
    const { currency, rates } = get()
    if (typeof amountInBase !== 'number' || isNaN(amountInBase)) {
      return formatCurrencyFromLib(0, currency)
    }

    if (!currency) {
      return amountInBase.toFixed(2)
    }

    const rate = rates[currency] || 1
    const convertedAmount = amountInBase * rate

    return formatCurrencyFromLib(convertedAmount, currency)
  },

  getConvertedAmount: (amountInBase: number) => {
    const { currency, rates } = get()
    if (!currency) return amountInBase
    const rate = rates[currency] || 1
    return amountInBase * rate
  },

  convertToBase: (amountInCurrentCurrency: number) => {
    const { currency, rates } = get()
    if (!currency) return amountInCurrentCurrency
    const rate = rates[currency] || 1
    return amountInCurrentCurrency / rate
  }
}))

// Helper to use the lib's formatting without importing cyclic dependency loops if possible.
// We import it here to use inside the store method.
import { formatCurrency as formatCurrencyFromLib, getCurrencySymbol } from '@/src/lib/currency'
