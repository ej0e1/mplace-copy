import { create } from 'zustand'
import api from '@/src/lib/api'
import { useAuthStore } from './auth'

interface CartItem {
  productId: string
  quantity: number
  product?: {
    id: string
    title: string
    price: number
    imageUrl?: string
    stock: number
    sellerCurrency?: string
  }
}

interface CartState {
  items: CartItem[]
  addItem: (item: CartItem) => Promise<void>
  removeItem: (productId: string) => Promise<void>
  updateQuantity: (productId: string, quantity: number) => Promise<void>
  clearCart: () => Promise<void>
  fetchCart: () => Promise<void>
  mergeCart: (guestItems: CartItem[]) => Promise<void>
  getTotal: () => number
  getItemCount: () => number
}

export const useCartStore = create<CartState>((set, get) => ({
  items: typeof window !== 'undefined' ? (() => {
    try {
      const stored = localStorage.getItem('cart-storage')
      if (stored) {
        const parsed = JSON.parse(stored)
        return parsed.state?.items || []
      }
    } catch { }
    return []
  })() : [],

  fetchCart: async () => {
    const { user } = useAuthStore.getState()
    if (!user) return

    try {
      const { data } = await api.get('/cart')
      set({ items: data })
    } catch (error) {
      console.error('Failed to fetch cart:', error)
    }
  },

  mergeCart: async (guestItems: CartItem[]) => {
    const { user } = useAuthStore.getState()
    if (!user || guestItems.length === 0) return

    try {
      // Fetch current user cart
      const { data: userItems } = await api.get('/cart')

      // Merge logic: Combine guest items and user items
      const mergedItems = [...userItems]
      guestItems.forEach(guestItem => {
        const existing = mergedItems.find(i => i.productId === guestItem.productId)
        if (existing) {
          existing.quantity += guestItem.quantity
        } else {
          mergedItems.push(guestItem)
        }
      })

      // Sync merged cart to backend
      await api.post('/cart/sync', { items: mergedItems.map(i => ({ productId: i.productId, quantity: i.quantity })) })

      // Refresh local state
      set({ items: mergedItems })

      // Clear local storage cart
      localStorage.removeItem('cart-storage')
    } catch (error) {
      console.error('Failed to merge cart:', error)
    }
  },

  addItem: async (item) => {
    const { user } = useAuthStore.getState()
    const existing = get().items.find((i) => i.productId === item.productId)
    let newItems: CartItem[]

    if (existing) {
      newItems = get().items.map((i) =>
        i.productId === item.productId
          ? { ...i, quantity: i.quantity + item.quantity }
          : i
      )
    } else {
      newItems = [...get().items, item]
    }

    set({ items: newItems })

    if (user) {
      try {
        const newQuantity = (existing?.quantity || 0) + item.quantity
        await api.post('/cart/item', { productId: item.productId, quantity: newQuantity })
      } catch (error) {
        console.error('Failed to sync item addition:', error)
      }
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('cart-storage', JSON.stringify({ state: { items: newItems } }))
    }
  },

  removeItem: async (productId) => {
    const { user } = useAuthStore.getState()
    const newItems = get().items.filter((i) => i.productId !== productId)
    set({ items: newItems })

    if (user) {
      try {
        await api.delete(`/cart/item/${productId}`)
      } catch (error) {
        console.error('Failed to sync item removal:', error)
      }
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('cart-storage', JSON.stringify({ state: { items: newItems } }))
    }
  },

  updateQuantity: async (productId, quantity) => {
    const { user } = useAuthStore.getState()
    if (quantity <= 0) {
      return get().removeItem(productId)
    }

    const newItems = get().items.map((i) =>
      i.productId === productId ? { ...i, quantity } : i
    )
    set({ items: newItems })

    if (user) {
      try {
        await api.post('/cart/item', { productId, quantity })
      } catch (error) {
        console.error('Failed to sync quantity update:', error)
      }
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('cart-storage', JSON.stringify({ state: { items: newItems } }))
    }
  },

  clearCart: async () => {
    const { user } = useAuthStore.getState()
    set({ items: [] })

    if (user) {
      try {
        await api.delete('/cart')
      } catch (error) {
        console.error('Failed to sync cart clear:', error)
      }
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('cart-storage', JSON.stringify({ state: { items: [] } }))
    }
  },

  getTotal: () => {
    return get().items.reduce((sum, item) => {
      const price = item.product?.price || 0
      return sum + price * item.quantity
    }, 0)
  },

  getItemCount: () => {
    return get().items.reduce((sum, item) => sum + item.quantity, 0)
  },
}))
