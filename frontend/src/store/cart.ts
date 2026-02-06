import { create } from 'zustand'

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
  addItem: (item: CartItem) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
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
  addItem: (item) => {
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
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cart-storage', JSON.stringify({ state: { items: newItems } }))
      } catch {
        // Ignore errors
      }
    }
  },
  removeItem: (productId) => {
    const newItems = get().items.filter((i) => i.productId !== productId)
    set({ items: newItems })
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cart-storage', JSON.stringify({ state: { items: newItems } }))
      } catch {
        // Ignore errors
      }
    }
  },
  updateQuantity: (productId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(productId)
    } else {
      const newItems = get().items.map((i) =>
        i.productId === productId ? { ...i, quantity } : i
      )
      set({ items: newItems })
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('cart-storage', JSON.stringify({ state: { items: newItems } }))
        } catch {
          // Ignore errors
        }
      }
    }
  },
  clearCart: () => {
    set({ items: [] })
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cart-storage', JSON.stringify({ state: { items: [] } }))
      } catch {
        // Ignore errors
      }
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
