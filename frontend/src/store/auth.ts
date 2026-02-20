import { create } from 'zustand'

interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  isSeller: boolean
  isAdmin: boolean
  referralCode?: string
  preferredCurrency?: string
  wallet?: {
    balance: number
  }
  bankName?: string
  accountHolderName?: string
  accountNumber?: string
  phoneNumber?: string
}

interface AuthState {
  user: User | null
  token: string | null
  isHydrated: boolean
  hydrate: () => void
  setAuth: (user: User, token: string) => void
  clearAuth: () => void
  updateUser: (user: User) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isHydrated: false,
  hydrate: () => {
    if (typeof window === 'undefined') {
      set({ isHydrated: true })
      return
    }
    try {
      const stored = localStorage.getItem('auth-storage')
      const parsed = stored ? JSON.parse(stored) : null
      const user = parsed?.state?.user || null
      const token = localStorage.getItem('token')
      set({ user, token, isHydrated: true })
    } catch {
      set({ user: null, token: null, isHydrated: true })
    }
  },
  setAuth: (user, token) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('token', token)
        localStorage.setItem('auth-storage', JSON.stringify({ state: { user, token } }))
      } catch {
        // Ignore errors
      }
    }
    set({ user, token, isHydrated: true })
  },
  clearAuth: () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('token')
        localStorage.removeItem('auth-storage')
        // Also clear currency preference on logout
        localStorage.removeItem('user-currency-preference')
      } catch {
        // Ignore errors
      }
    }
    set({ user: null, token: null, isHydrated: true })
  },
  updateUser: (user) => {
    set({ user })
    if (typeof window !== 'undefined') {
      try {
        const current = useAuthStore.getState()
        localStorage.setItem('auth-storage', JSON.stringify({ state: { user, token: current.token } }))
      } catch {
        // Ignore errors
      }
    }
  },
}))
