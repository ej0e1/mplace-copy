'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { SnackbarProvider } from '@/src/components/Snackbar'
import CartDrawer from '@/src/components/CartDrawer'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <SnackbarProvider>
        {children}
        <CartDrawer />
      </SnackbarProvider>
    </QueryClientProvider>
  )
}
