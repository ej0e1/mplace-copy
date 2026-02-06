'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { SnackbarProvider } from '@/src/components/Snackbar'
import { ConfirmProvider } from '@/src/hooks/useConfirm'
import CartDrawer from '@/src/components/CartDrawer'
import CartSync from '@/src/components/CartSync'
import { useCurrencyStore } from '@/src/store/currency'
import { useAuthStore } from '@/src/store/auth'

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

  useEffect(() => {
    hydrateAuth()
    fetchPlatformDefault()
  }, [fetchPlatformDefault, hydrateAuth])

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
