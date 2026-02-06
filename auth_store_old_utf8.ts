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
}

interface AuthState {
  user: User | null
  token: string | null
  setAuth: (user: User, token: string) => void
  clearAuth: () => void
  updateUser: (user: User) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: typeof window !== 'undefined' ? (() => {
    try {
      const stored = localStorage.getItem('auth-storage')
      if (stored) {
        const parsed = JSON.parse(stored)
        return parsed.state?.user || null
      }
    } catch {}
    return null
  })() : null,
  token: typeof window !== 'undefined' ? (() => {
    try {
      return localStorage.getItem('token')
    } catch {}
    return null
  })() : null,
  setAuth: (user, token) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('token', token)
        localStorage.setItem('auth-storage', JSON.stringify({ state: { user, token } }))
      } catch {
        // Ignore errors
      }
    }
    set({ user, token })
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
    set({ user: null, token: null })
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
