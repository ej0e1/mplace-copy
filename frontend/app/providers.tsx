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
import { fetchPublicConfig, primePublicConfigCache, type PublicConfig } from '@/src/lib/publicConfig'

const PUBLIC_CONFIG_REFRESH_MS = 60 * 1000

export function Providers({
  children,
  initialPublicConfig,
}: {
  children: React.ReactNode
  initialPublicConfig?: PublicConfig | null
}) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  }))
  const applyPublicConfig = useCurrencyStore((state) => state.applyPublicConfig)
  const fetchPlatformDefault = useCurrencyStore((state) => state.fetchPlatformDefault)
  const hydrateAuth = useAuthStore((state) => state.hydrate)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    hydrateAuth()
    if (initialPublicConfig) {
      primePublicConfigCache(initialPublicConfig)
      applyPublicConfig(initialPublicConfig)
      return
    }
    void fetchPlatformDefault(true)
  }, [applyPublicConfig, fetchPlatformDefault, hydrateAuth, initialPublicConfig])

  useEffect(() => {
    const refreshConfig = async () => {
      try {
        const config = await fetchPublicConfig(true)
        applyPublicConfig(config)
        window.dispatchEvent(new CustomEvent('public-config:updated'))
      } catch {
        // Ignore periodic refresh failures and keep current UI state.
      }
    }

    const intervalId = window.setInterval(() => {
      void refreshConfig()
    }, PUBLIC_CONFIG_REFRESH_MS)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [applyPublicConfig])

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
