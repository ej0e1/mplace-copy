import { create } from 'zustand'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'

interface CartItem {
  productId: string
  variantId?: string
  quantity: number
  product?: {
    id: string
    title: string
    price: number
    imageUrl?: string
    stock: number
    variantName?: string
    requireEmail?: boolean
    requireWhatsapp?: boolean
    requireContactAfterPayment?: boolean
    contactInstruction?: string | null
  }
}

interface CartState {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (productId: string, variantId?: string) => void
  updateQuantity: (productId: string, quantity: number, variantId?: string) => void
  clearCart: () => void
  setItems: (items: CartItem[]) => void
  getTotal: () => number
  getItemCount: () => number
}

const GUEST_CART_KEY = 'cart-guest'
const LEGACY_CART_KEY = 'cart-storage'

const loadGuestCart = () => {
  if (typeof window === 'undefined') return []
  try {
    const stored = localStorage.getItem(GUEST_CART_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      return parsed.state?.items || []
    }
    const legacy = localStorage.getItem(LEGACY_CART_KEY)
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy)
      const items = parsedLegacy.state?.items || []
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ state: { items } }))
      localStorage.removeItem(LEGACY_CART_KEY)
      return items
    }
  } catch { }
  return []
}

const saveGuestCart = (items: CartItem[]) => {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ state: { items } }))
  } catch {
    // Ignore errors
  }
}

const clearGuestCartStorage = () => {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(GUEST_CART_KEY)
  } catch {
    // Ignore errors
  }
}

const persistUserCart = async (items: CartItem[]) => {
  try {
    await api.put('/cart', {
      items: items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    })
  } catch {
    // Ignore errors
  }
}

const persistCart = (items: CartItem[]) => {
  const user = useAuthStore.getState().user
  if (user) {
    void persistUserCart(items)
  } else {
    saveGuestCart(items)
  }
}

export const useCartStore = create<CartState>((set, get) => ({
  items: typeof window !== 'undefined' ? (() => {
    try {
      const authStored = localStorage.getItem('auth-storage')
      const parsedAuth = authStored ? JSON.parse(authStored) : null
      const hasUser = !!parsedAuth?.state?.user?.id
      if (!hasUser) {
        return loadGuestCart()
      }
    } catch { }
    return []
  })() : [],
  addItem: (item) => {
    const existing = get().items.find((i) => i.productId === item.productId && i.variantId === item.variantId)
    let newItems: CartItem[]
    if (existing) {
      newItems = get().items.map((i) =>
        (i.productId === item.productId && i.variantId === item.variantId)
          ? { ...i, quantity: i.quantity + item.quantity }
          : i
      )
    } else {
      newItems = [...get().items, item]
    }
    set({ items: newItems })
    persistCart(newItems)
  },
  removeItem: (productId, variantId) => {
    const newItems = get().items.filter((i) => !(i.productId === productId && i.variantId === variantId))
    set({ items: newItems })
    persistCart(newItems)
  },
  updateQuantity: (productId, quantity, variantId) => {
    if (quantity <= 0) {
      get().removeItem(productId, variantId)
    } else {
      const newItems = get().items.map((i) =>
        (i.productId === productId && i.variantId === variantId) ? { ...i, quantity } : i
      )
      set({ items: newItems })
      persistCart(newItems)
    }
  },
  clearCart: () => {
    set({ items: [] })
    persistCart([])
  },
  setItems: (items) => {
    set({ items })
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

export { clearGuestCartStorage, loadGuestCart }
