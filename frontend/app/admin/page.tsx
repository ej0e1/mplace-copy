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
import DashboardCharts from './components/DashboardCharts'
import RecentActivity from './components/RecentActivity'
import PendingActions from './components/PendingActions'
import SystemHealth from './components/SystemHealth'
import QuickActions from './components/QuickActions'

// export const dynamic = 'force-dynamic'

interface DashboardData {
  stats: {
    totalUsers: number
    totalRevenue: number
    totalOrders: number
    activeProducts: number
    sellers: number // Note: Backend needs to return this, currently returns "sellers" outside stats object in old endpoint, but inside in new one?
  }
  pendingActions: {
    withdrawals: number
    sellerApps: number
    disputes: number
  }
  recentActivity: any[]
  charts: any[]
}

// Helper for StatCard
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

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* KPI Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 glass rounded-2xl border border-card-border" />
        ))}
      </div>
      {/* Pending Actions Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-24 glass rounded-2xl border border-card-border" />
        ))}
      </div>
      {/* Charts Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-64 glass rounded-2xl border border-card-border" />
        <div className="h-64 glass rounded-2xl border border-card-border" />
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  const { convertPrice } = useCurrencyStore()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = async () => {
    try {
      const res = await api.get('/admin/dashboard-data')
      setData(res.data)
      setError(null)
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error)
      setError('Failed to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  if (loading) return <DashboardSkeleton />

  if (error) {
    return (
      <div className="glass rounded-2xl border border-card-border p-6 text-center">
        <p className="text-gray-300 mb-4">{error}</p>
        <button onClick={() => { setLoading(true); fetchData() }} className="px-5 py-2 rounded-lg bg-purple-600 text-white">Retry</button>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="animate-slide-up space-y-8">
      {/* 1. KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatCard
          title="Total Users"
          value={data.stats.totalUsers.toString()}
          icon={UsersIcon}
          gradient="from-purple-600 to-purple-800"
        />
        <StatCard
          title="Active Products"
          value={data.stats.activeProducts.toString()}
          icon={CubeIcon}
          gradient="from-purple-600 to-indigo-600"
        />
        <StatCard
          title="Total Orders"
          value={data.stats.totalOrders.toString()}
          icon={ShoppingBagIcon}
          gradient="from-purple-500 to-violet-600"
        />
        <StatCard
          title="Total Revenue"
          value={`${convertPrice(Number(data.stats.totalRevenue))}`}
          icon={CurrencyDollarIcon}
          gradient="from-green-500 to-emerald-600"
        />
      </div>

      {/* 2. Pending Actions */}
      <PendingActions counts={data.pendingActions} />

      {/* 3. Charts */}
      <DashboardCharts data={data.charts} />

      {/* 4. Bottom Grid: Activity & Quick Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <RecentActivity activities={data.recentActivity} />
        </div>
        <div className="space-y-6">
          <QuickActions />
          <SystemHealth />
        </div>
      </div>
    </div>
  )
}
