'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { SnackbarProvider } from '@/src/components/Snackbar'
import { ConfirmProvider } from '@/src/hooks/useConfirm'
import CartDrawer from '@/src/components/CartDrawer'
import CartSync from '@/src/components/CartSync'
import { useCurrencyStore } from '@/src/store/currency'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  }))
  const fetchPlatformDefault = useCurrencyStore((state) => state.fetchPlatformDefault)

  useEffect(() => {
    fetchPlatformDefault()
  }, [fetchPlatformDefault])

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
