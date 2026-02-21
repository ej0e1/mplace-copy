'use client'

// Force dynamic rendering to prevent caching of seller-specific data
// export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import axios from 'axios'
import { useRouter } from 'next/navigation'

import Link from 'next/link'
import {
  Squares2X2Icon,
  ClipboardDocumentListIcon,
  ShoppingBagIcon,
  InformationCircleIcon,
  WalletIcon,
  Cog6ToothIcon,
  CurrencyDollarIcon,
  ClockIcon,
  ChartBarIcon,
  BuildingStorefrontIcon,
  ArrowRightOnRectangleIcon,
  ArrowLeftOnRectangleIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  TruckIcon,
  BanknotesIcon,
  NoSymbolIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import { useSellerNotifications } from '@/src/hooks/useNotifications'
import { useCategoryStore } from '@/src/store/category'
import { useConfirm } from '@/src/hooks/useConfirm'
import DisputeDetailModal from '@/src/components/DisputeDetailModal'
import { DashboardTab } from './_tabs/DashboardTab'
import { ListingsTab } from './_tabs/ListingsTab'
import { OrdersTab } from './_tabs/OrdersTab'
import { ManualOrdersTab } from './_tabs/ManualOrdersTab'
import { DisputesTab } from './_tabs/DisputesTab'
import { WithdrawalsTab } from './_tabs/WithdrawalsTab'
import { SettingsTab } from './_tabs/SettingsTab'
import { SellerStatCard } from './_components/SellerStatCard'

export default function SellerDashboardPage() {
  const snackbar = useSnackbar()
  const router = useRouter()
  const authStore = useAuthStore()
  const { user, isHydrated } = useAuthStore((state) => ({
    user: state.user,
    isHydrated: state.isHydrated,
  }))
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { convertPrice } = useCurrencyStore()

  // Notifications
  const { counts } = useSellerNotifications()

  const fetchDashboardData = async (signal?: AbortSignal) => {
    try {
      const results = await Promise.allSettled([
        api.get('/seller/dashboard', { signal }),
      ])

      const dashboardRes = results[0]
      if (dashboardRes.status === 'fulfilled') {
        setDashboardData(dashboardRes.value.data)
        setError(null)
      } else if (!axios.isCancel(dashboardRes.reason)) {
        throw dashboardRes.reason
      }
    } catch (error) {
      console.error('Failed to fetch seller dashboard:', error)
      setError('Failed to load seller dashboard. Please try again.')
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    if (!isHydrated) return

    if (!user) {
      setLoading(false)
      router.push('/login')
      return
    }

    if (!user.isSeller) {
      setLoading(false)
      router.push('/dashboard')
      return
    }

    const controller = new AbortController()
    setLoading(true)
    fetchDashboardData(controller.signal)

    return () => controller.abort()
  }, [user?.id, isHydrated, router])


  if (loading) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl animate-pulse">
          {/* Skeleton Header */}
          <div className="flex justify-between items-center mb-8">
            <div className="h-8 w-48 bg-white/5 rounded-lg"></div>
            <div className="flex gap-3">
              <div className="h-10 w-32 bg-white/5 rounded-lg"></div>
              <div className="h-10 w-24 bg-white/5 rounded-lg"></div>
            </div>
          </div>

          {/* Skeleton Tabs */}
          <div className="flex gap-2 mb-8 overflow-x-auto">
            {[1, 2, 3, 4, 5, 6, 7].map(i => (
              <div key={i} className="h-10 w-24 bg-white/5 rounded-lg flex-shrink-0"></div>
            ))}
          </div>

          {/* Skeleton Content */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-white/5 rounded-2xl border border-white/5"></div>
            ))}
          </div>

          <div className="h-64 bg-white/5 rounded-2xl border border-white/5"></div>
        </div>
      </div>
    )
  }

  if ((!user || !user.isSeller) && isHydrated) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl text-center text-gray-400">
          Redirecting...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl">
          <div className="glass rounded-2xl border border-card-border p-6 text-center">
            <p className="text-gray-300 mb-4">{error}</p>
            <button
              onClick={() => {
                setLoading(true)
                fetchDashboardData()
              }}
              className="px-5 py-2 rounded-lg bg-accent-cyan text-black font-semibold"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!dashboardData) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl text-center text-gray-400">
          No seller dashboard data available yet.
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Header: Title + Actions */}
        <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
            Seller Dashboard
          </h1>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-300 border border-card-border hover:border-gray-500 hover:text-white transition-all outline-none focus:ring-2 focus:ring-purple-500/50 focus:ring-offset-2 focus:ring-offset-background"
            >
              <Squares2X2Icon className="w-4 h-4 text-accent-cyan" />
              <span>Switch to buyer</span>
            </Link>
            <button
              onClick={() => {
                authStore.clearAuth()
                router.push('/')
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-300 border border-red-500/30 hover:border-red-500/50 hover:text-red-400 transition-all outline-none focus:ring-2 focus:ring-red-500/50 focus:ring-offset-2 focus:ring-offset-background"
            >
              <ArrowLeftOnRectangleIcon className="w-4 h-4 text-red-400" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Stats - single row, 4 cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <SellerStatCard title="Total Sales" value={dashboardData.totalSales.toString()} icon={ChartBarIcon} />
          <SellerStatCard title="Revenue" value={convertPrice(Number(dashboardData.totalRevenue))} icon={CurrencyDollarIcon} />
          <SellerStatCard title="Active Listings" value={dashboardData.activeListings.toString()} icon={BuildingStorefrontIcon} />
          <SellerStatCard title="Pending Orders" value={(dashboardData.pendingOrdersCount ?? 0).toString()} icon={ClockIcon} />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 overflow-x-auto scrollbar-hide">
          <div className="flex gap-1 min-w-max">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: Squares2X2Icon },
              { id: 'listings', label: 'Listings', icon: ClipboardDocumentListIcon },
              { id: 'orders', label: 'Orders', icon: ShoppingBagIcon },
              { id: 'manualOrders', label: 'Manual Orders', icon: TruckIcon, badge: counts.manualOrders },
              { id: 'disputes', label: 'Disputes', icon: InformationCircleIcon, badge: counts.disputes },
              { id: 'withdrawals', label: 'Withdrawals', icon: WalletIcon },
              { id: 'settings', label: 'Settings', icon: Cog6ToothIcon },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 sm:px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 whitespace-nowrap text-sm ${activeTab === tab.id
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                  {'badge' in tab && (tab.badge as number) > 0 && (
                    <span className="ml-1 px-2 py-0.5 text-xs bg-red-500 text-white rounded-full transition-all animate-pulse-subtle">
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {activeTab === 'dashboard' && dashboardData && (
          <DashboardTab
            dashboardData={dashboardData}
            convertPrice={convertPrice}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'listings' && <ListingsTab />}
        {activeTab === 'orders' && <OrdersTab />}
        {activeTab === 'manualOrders' && <ManualOrdersTab />}
        {activeTab === 'disputes' && <DisputesTab />}
        {activeTab === 'withdrawals' && <WithdrawalsTab />}
        {activeTab === 'settings' && <SettingsTab onSettingsUpdate={fetchDashboardData} />}
      </div>
    </div>
  )
}