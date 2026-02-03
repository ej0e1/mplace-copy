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
    } catch {}
  }
  return { currency: 'MYR', isUserOverride: false }
}

const initialState = getInitialCurrency()

export const useCurrencyStore = create<CurrencyState>()((set, get) => ({
  currency: initialState.currency,
  adminDefault: 'MYR',
  isUserOverride: initialState.isUserOverride,
  isInitialized: false,
  
  setCurrency: (currency: string) => {
    set({ currency, isUserOverride: true })
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, currency)
      } catch {}
    }
  },
  
  fetchPlatformDefault: async () => {
    const { isUserOverride } = get()
    
    try {
      const res = await fetch('/api/config/public')
      if (res.ok) {
        const data = await res.json()
        const adminCurrency = data.defaultCurrency || 'MYR'
        
        if (isUserOverride) {
          set({ adminDefault: adminCurrency, isInitialized: true })
        } else {
          set({ currency: adminCurrency, adminDefault: adminCurrency, isInitialized: true })
        }
      }
    } catch (error) {
      console.error('Failed to fetch platform default currency:', error)
      if (!isUserOverride) {
        set({ currency: 'MYR', adminDefault: 'MYR', isInitialized: true })
      } else {
        set({ adminDefault: 'MYR', isInitialized: true })
      }
    }
  },
  
  resetToAdminDefault: () => {
    const { adminDefault } = get()
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {}
    }
    set({ currency: adminDefault, isUserOverride: false })
  },
  
  getAdminSymbol: () => {
    const { adminDefault } = get()
    return getCurrencySymbol(adminDefault)
  },
}))
