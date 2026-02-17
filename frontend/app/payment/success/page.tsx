'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Navigation from '@/src/components/Navigation'

export default function PaymentSuccessPage() {
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const status = (searchParams.get('status') || searchParams.get('status_id') || '').toLowerCase()
    if (status === '1' || status === 'success' || status === 'paid') {
      router.replace('/dashboard?tab=library&payment=success')
      return
    }

    router.replace('/cart')
  }, [router, searchParams])

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />
      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <div className="glass rounded-2xl border border-card-border p-8 text-center">
          <h1 className="text-2xl font-semibold mb-3">Processing payment result...</h1>
          <p className="text-gray-400">Please wait while we verify your payment.</p>
        </div>
      </div>
    </div>
  )
}
