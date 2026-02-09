'use client'

import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  UsersIcon,
  BuildingStorefrontIcon,
  CubeIcon,
  ShoppingBagIcon,
  CurrencyDollarIcon,
} from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useCurrencyStore } from '@/src/store/currency'
import { Skeleton } from '@/src/components/Skeleton'

export const dynamic = 'force-dynamic'

function StatCard({ title, value, icon: Icon, gradient }: {
  title: string
  value: string
  icon: any
  gradient: string
}) {
  return (
    <div className="glass rounded-2xl p-6 border border-card-border hover:border-purple-800/70 transition-all">
      <div className="flex items-center justify-between mb-4">
        <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg`}>
          <Icon className="w-7 h-7 text-white" />
        </div>
      </div>
      <h3 className="text-sm text-gray-400 mb-1">{title}</h3>
      <p className="text-3xl font-bold">{value}</p>
    </div>
  )
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6 animate-pulse">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="glass rounded-2xl p-6 border border-card-border">
          <div className="flex items-center justify-between mb-4">
            <Skeleton className="w-14 h-14 rounded-xl" />
          </div>
          <Skeleton className="h-4 w-20 mb-2" />
          <Skeleton className="h-8 w-24" />
        </div>
      ))}
    </div>
  )
}

export default function AdminDashboardPage() {
  const { convertPrice } = useCurrencyStore()
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = async (signal?: AbortSignal) => {
    const startTime = Date.now()
    try {
      const res = await api.get('/admin/stats', { signal })
      if (!signal?.aborted) {
        const elapsed = Date.now() - startTime
        if (elapsed < 300) {
          await new Promise(resolve => setTimeout(resolve, 300 - elapsed))
        }
        setStats(res.data)
        setError(null)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch stats:', error)
        setError('Failed to load admin stats. Please try again.')
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchStats(controller.signal)
    return () => controller.abort()
  }, [])

  if (loading) {
    return <StatsSkeleton />
  }

  if (error) {
    return (
      <div className="glass rounded-2xl border border-card-border p-6 text-center">
        <p className="text-gray-300 mb-4">{error}</p>
        <button
          onClick={() => {
            setLoading(true)
            fetchStats()
          }}
          className="px-5 py-2 rounded-lg bg-accent-cyan text-black font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="text-center text-gray-400">
        No admin stats available yet.
      </div>
    )
  }

  return (
    <div className="animate-slide-up">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
        <StatCard title="Total Users" value={stats.users.toString()} icon={UsersIcon} gradient="from-purple-600 to-purple-800" />
        <StatCard title="Sellers" value={stats.sellers.toString()} icon={BuildingStorefrontIcon} gradient="from-purple-500 to-pink-600" />
        <StatCard title="Products" value={stats.products.toString()} icon={CubeIcon} gradient="from-purple-600 to-indigo-600" />
        <StatCard title="Orders" value={stats.orders.toString()} icon={ShoppingBagIcon} gradient="from-purple-500 to-violet-600" />
        <StatCard title="Total Revenue" value={`${convertPrice(Number(stats.totalRevenue))}`} icon={CurrencyDollarIcon} gradient="from-green-500 to-emerald-600" />
      </div>
    </div>
  )
}
