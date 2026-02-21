'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { SnackbarProvider } from '@/src/components/Snackbar'
import { ConfirmProvider } from '@/src/hooks/useConfirm'
import CartDrawer from '@/src/components/CartDrawer'
import CartSync from '@/src/components/CartSync'
import { useCurrencyStore } from '@/src/store/currency'
import { useAuthStore } from '@/src/store/auth'
import { fetchPublicConfig } from '@/src/lib/publicConfig'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  }))
  const fetchPlatformDefault = useCurrencyStore((state) => state.fetchPlatformDefault)
  const hydrateAuth = useAuthStore((state) => state.hydrate)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    void fetchPublicConfig().catch(() => null)
    hydrateAuth()
    fetchPlatformDefault()
  }, [fetchPlatformDefault, hydrateAuth])

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuth()
      if (pathname !== '/login') {
        router.push('/login')
      }
    }
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized)
    }
  }, [clearAuth, router, pathname])

  return (
    <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <SnackbarProvider>
          {children}
          <CartDrawer />
          <CartSync />
        </SnackbarProvider>
      </ConfirmProvider>
    </QueryClientProvider>
  )
}
