'use client'

import { useEffect, useRef } from 'react'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { clearGuestCartStorage, loadGuestCart, useCartStore } from '@/src/store/cart'

const mergeCartItems = (serverItems: any[], guestItems: any[]) => {
  const merged = new Map<string, any>()

  for (const item of serverItems) {
    if (!item?.productId) continue
    merged.set(item.productId, { ...item })
  }

  for (const item of guestItems) {
    if (!item?.productId) continue
    const existing = merged.get(item.productId)
    if (existing) {
      merged.set(item.productId, {
        ...existing,
        quantity: (existing.quantity || 0) + (item.quantity || 0),
        product: existing.product || item.product,
      })
    } else {
      merged.set(item.productId, { ...item })
    }
  }

  return Array.from(merged.values()).filter((item) => item.quantity > 0)
}

export default function CartSync() {
  const { user } = useAuthStore()
  const setItems = useCartStore((state) => state.setItems)
  const prevUserId = useRef<string | null>(null)
  const hydratedGuest = useRef(false)

  // Hydrate guest cart from localStorage on mount (cart store starts empty to match SSR)
  useEffect(() => {
    if (hydratedGuest.current) return
    hydratedGuest.current = true
    const currentUser = useAuthStore.getState().user
    if (!currentUser) {
      const guestItems = loadGuestCart()
      if (guestItems.length > 0) {
        setItems(guestItems)
      }
    }
  }, [setItems])

  useEffect(() => {
    const currentUserId = user?.id || null
    if (prevUserId.current === currentUserId) return

    const handleLogout = () => {
      clearGuestCartStorage()
      setItems([])
    }

    const handleLogin = async () => {
      try {
        const guestItems = loadGuestCart()
        const res = await api.get('/cart')
        const serverItems = Array.isArray(res.data?.items) ? res.data.items : []
        const mergedItems = mergeCartItems(serverItems, guestItems)
        setItems(mergedItems)
        if (guestItems.length > 0) {
          await api.put('/cart', {
            items: mergedItems.map((item: any) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
          })
          clearGuestCartStorage()
        }
      } catch {
        // Ignore sync errors
      }
    }

    if (!currentUserId) {
      if (prevUserId.current) {
        handleLogout()
      }
      prevUserId.current = currentUserId
      return
    } else {
      prevUserId.current = currentUserId
      const timeoutId = window.setTimeout(() => {
        void handleLogin()
      }, 500)
      return () => {
        window.clearTimeout(timeoutId)
      }
    }
  }, [user?.id, setItems])

  return null
}
