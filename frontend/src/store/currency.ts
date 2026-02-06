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
  setCurrency: (currency: string) => void
  fetchPlatformDefault: () => Promise<void>
  resetToAdminDefault: () => void
  getAdminSymbol: () => string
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

  setCurrency: (currency: string) => {
    // No-op: User cannot set currency anymore
    console.warn('User currency selection is disabled. Using platform default.')
  },

  fetchPlatformDefault: async () => {
    try {
      const res = await fetch('/api/config/public')
      if (res.ok) {
        const data = await res.json()
        const adminCurrency = data.defaultCurrency || 'MYR'

        // Always enforce admin currency
        set({
          currency: adminCurrency,
          adminDefault: adminCurrency,
          isInitialized: true
        })
      }
    } catch (error) {
      console.error('Failed to fetch platform default currency:', error)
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
}))
