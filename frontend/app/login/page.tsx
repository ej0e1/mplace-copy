'use client'
import { useEffect } from 'react'
import { useUIStore } from '@/src/store/ui'
import Navigation from '@/src/components/Navigation'

export default function LoginPage() {
  const { openLogin } = useUIStore()

  useEffect(() => {
    openLogin()
  }, [])

  return (
    <div className="min-h-screen bg-background relative z-10">
      <Navigation />
    </div>
  )
}
