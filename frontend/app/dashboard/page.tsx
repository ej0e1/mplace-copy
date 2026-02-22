'use client'
// Force build refresh 2026-02-06

// Force dynamic rendering to prevent caching of user-specific dashboard data
// export const dynamic = 'force-dynamic'

import { useEffect, useState, Suspense } from 'react'
import axios from 'axios'
import { useRouter, useSearchParams } from 'next/navigation'

import Link from 'next/link'
import { useCartStore } from '@/src/store/cart'
import {
  CreditCardIcon,
  ShoppingBagIcon,
  CurrencyDollarIcon,
  ChartBarIcon,
  BookOpenIcon,
  WalletIcon,
  GiftIcon,
  InformationCircleIcon,
  Cog6ToothIcon,
  Squares2X2Icon,
  CubeIcon,
  ArrowRightOnRectangleIcon,
  BanknotesIcon,
  BuildingStorefrontIcon,
  ClipboardDocumentListIcon,
  CheckCircleIcon,
  BoltIcon,
  XCircleIcon,
  ClockIcon,
  TruckIcon,
  ShieldCheckIcon,
  StarIcon,
} from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import DisputeDetailModal from '@/src/components/DisputeDetailModal'
import { useConfirm } from '@/src/hooks/useConfirm'
import InlineSpinner from '@/src/components/InlineSpinner'
import { formatCurrency } from '@/src/lib/currency'

interface DashboardData {
  balance: number
  totalPurchases: number
  totalSpent: number
  monthlySpent: number
  recentActivity: any[]
}

interface SellerApplication {
  id: string
  status: 'pending' | 'approved' | 'rejected'
  reason?: string
  submittedAt: string
  reviewedAt?: string
}

function DashboardContentSkeleton() {
  return (
    <div className="space-y-6 sm:space-y-7 animate-pulse">
      <div className="h-40 glass rounded-2xl sm:rounded-3xl border border-card-border" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-32 glass rounded-2xl border border-card-border" />
        ))}
      </div>
      <div className="h-52 glass rounded-2xl border border-card-border" />
    </div>
  )
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl">
          <DashboardContentSkeleton />
        </div>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  )
}

function DashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user, isHydrated } = useAuthStore((state) => ({
    user: state.user,
    isHydrated: state.isHydrated,
  }))
  const updateUser = useAuthStore((state) => state.updateUser)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const { clearCart } = useCartStore()
  const { convertPrice } = useCurrencyStore()
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null)
  const [showSellerApplicationModal, setShowSellerApplicationModal] = useState(false)
  const [sellerApplicationData, setSellerApplicationData] = useState({ businessName: '', businessDescription: '' })
  const [submittingApplication, setSubmittingApplication] = useState(false)

  // Dispute Detail
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null)

  const snackbar = useSnackbar()

  // Handle URL params for Stripe redirects
  useEffect(() => {
    const success = searchParams.get('success')
    const payment = searchParams.get('payment')
    const canceled = searchParams.get('canceled')
    const tab = searchParams.get('tab')

    if (success === 'true') {
      setNotification({ type: 'success', message: 'Funds added to your wallet successfully!' })
      // Clean up URL
      router.replace('/dashboard')
    } else if (payment === 'success') {
      setNotification({ type: 'success', message: 'Payment successful! Check your library for your purchase.' })
      clearCart() // Clear cart after successful Stripe payment
      setActiveTab('library')
      router.replace('/dashboard?tab=library')
    } else if (canceled === 'true') {
      setNotification({ type: 'error', message: 'Payment was cancelled.' })
      router.replace('/dashboard')
    }

    if (tab) {
      setActiveTab(tab)
    }

    // Auto-hide notification after 5 seconds
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [searchParams])

  const fetchDashboardData = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/dashboard/buyer', { signal })
      if (signal?.aborted) return

      setDashboardData(res.data)
      setError(null)
    } catch (error: any) {
      if (error.name === 'CanceledError' || error.name === 'AbortError' || axios.isCancel(error)) {
        return
      }
      console.error('Failed to fetch dashboard:', error)
      setError('Failed to load dashboard data. Please try again.')
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  // Fetch dashboard data when auth state resolves
  useEffect(() => {
    if (!isHydrated) return

    if (!user?.id) {
      setLoading(false)
      router.push('/login')
      return
    }

    const controller = new AbortController()
    setLoading(true)
    fetchDashboardData(controller.signal)

    return () => {
      controller.abort()
    }
  }, [user?.id, isHydrated, router])


  const handleToggleSeller = async () => {
    try {
      const res = await api.post('/auth/toggle-seller')
      updateUser(res.data.user)
      if (typeof window !== 'undefined') {
        localStorage.setItem('token', res.data.token)
      }
      if (res.data.user.isSeller) {
        router.push('/seller')
      }
    } catch (error: any) {
      console.error('Failed to toggle seller mode:', error)
      if (error.response?.data?.requiresApplication) {
        setShowSellerApplicationModal(true)
      }
    }
  }

  const handleSubmitSellerApplication = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingApplication(true)
    try {
      const res = await api.post('/seller-applications/apply', sellerApplicationData)
      snackbar.success(res.data.message || 'Application submitted successfully!')
      setShowSellerApplicationModal(false)
      setSellerApplicationData({ businessName: '', businessDescription: '' })
      // Refresh user data to get updated application status
      const userRes = await api.get('/auth/me')
      updateUser(userRes.data)
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to submit application')
    } finally {
      setSubmittingApplication(false)
    }
  }

  const getSellerApplicationStatus = () => {
    const app = (user as any)?.sellerApplication as SellerApplication | undefined
    return app
  }

  if (!user && isHydrated) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl text-center text-gray-400">
          Redirecting to login...
        </div>
      </div>
    )
  }

  if (error && !dashboardData) {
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

  if (!loading && !dashboardData) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl text-center text-gray-400">
          No dashboard data available yet.
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Notification Banner */}
        {notification && (
          <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 animate-fade-in ${notification.type === 'success'
            ? 'bg-green-500/20 border border-green-500/30 text-green-400'
            : 'bg-red-500/20 border border-red-500/30 text-red-400'
            }`}>
            {notification.type === 'success' ? (
              <CheckCircleIcon className="w-6 h-6 flex-shrink-0" />
            ) : (
              <XCircleIcon className="w-6 h-6 flex-shrink-0" />
            )}
            <span className="flex-1">{notification.message}</span>
            <button
              onClick={() => setNotification(null)}
              className="text-current hover:opacity-70"
            >
              ✕
            </button>
          </div>
        )}

        {/* Welcome Section */}
        <div className="mb-6 sm:mb-8 animate-fade-in flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 text-white">
              My Account
            </h1>
            <p className="text-gray-500 text-sm sm:text-lg">{user?.email}</p>
          </div>

          <div className="flex items-center gap-3">
            {user?.isSeller && (
              <Link
                href="/seller"
                className="flex items-center gap-2 px-4 py-2 bg-card border border-card-border hover:border-gray-500 rounded-lg text-sm font-medium text-gray-300 hover:text-white transition-all shadow-sm"
              >
                <BuildingStorefrontIcon className="w-4 h-4 text-accent-cyan" />
                <span>Switch to seller</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                clearAuth()
                router.push('/')
              }}
              className="flex items-center gap-2 px-4 py-2 bg-card border border-card-border hover:border-red-500/50 rounded-lg text-sm font-medium text-gray-300 hover:text-red-400 transition-all shadow-sm"
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4 text-red-400" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Modern Tabs - Scrollable on Mobile */}
        <div className="flex gap-1 mb-6 sm:mb-8 glass rounded-xl p-1 overflow-x-auto scrollbar-hide">
          <div className="flex gap-1 min-w-max">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: Squares2X2Icon },
              { id: 'library', label: 'My Library', icon: BookOpenIcon },
              { id: 'withdrawals', label: 'Withdrawals', icon: WalletIcon },
              { id: 'referrals', label: 'Referrals', icon: GiftIcon },
              { id: 'disputes', label: 'Disputes', icon: InformationCircleIcon },
              { id: 'settings', label: 'Settings', icon: Cog6ToothIcon },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (activeTab === tab.id) return
                    setActiveTab(tab.id)
                  }}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg font-medium transition-all duration-200 flex items-center gap-2 whitespace-nowrap text-xs sm:text-sm ${activeTab === tab.id
                    ? 'bg-accent-cyan text-black'
                    : 'text-gray-400 hover:text-white hover:bg-card'
                    }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'dashboard' && (
          loading ? (
            <DashboardContentSkeleton />
          ) : dashboardData ? (
            <div className="space-y-6 sm:space-y-7 animate-slide-up">
              {/* Wallet Focus */}
              <div className="glass rounded-2xl sm:rounded-3xl border border-purple-500/30 bg-gradient-to-br from-purple-900/35 via-background to-background p-5 sm:p-7">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg">
                      <CreditCardIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm tracking-wide uppercase text-gray-400 mb-1">Wallet Balance</p>
                      <p className="text-3xl sm:text-4xl font-bold text-white leading-tight">{convertPrice(dashboardData.balance)}</p>
                      <p className="text-sm text-gray-400 mt-1">Available to spend instantly</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/wallet"
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent-cyan text-black font-semibold hover:opacity-90 transition-opacity"
                    >
                      <BanknotesIcon className="w-5 h-5" />
                      Add Funds
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveTab('library')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 border border-card-border text-gray-200 hover:border-purple-500/50 transition-colors"
                    >
                      <BookOpenIcon className="w-5 h-5 text-purple-300" />
                      Go to Library
                    </button>
                  </div>
                </div>
              </div>

              {/* Stats Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  title="Total Purchases"
                  value={dashboardData.totalPurchases.toString()}
                  subtitle="Lifetime orders"
                  icon={ShoppingBagIcon}
                  gradient="from-purple-500 to-pink-600"
                />
                <StatCard
                  title="Total Spent"
                  value={convertPrice(dashboardData.totalSpent)}
                  subtitle="Lifetime spending"
                  icon={CurrencyDollarIcon}
                  gradient="from-purple-600 to-indigo-600"
                />
                <StatCard
                  title="Monthly Spending"
                  value={convertPrice(dashboardData.monthlySpent)}
                  subtitle="This month"
                  icon={ChartBarIcon}
                  gradient="from-purple-500 to-violet-600"
                />
              </div>

              {/* Action Center */}
              <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
                <div className="mb-4 sm:mb-5">
                  <h2 className="text-xl sm:text-2xl font-bold">Action Center</h2>
                  <p className="text-sm text-gray-400 mt-1">Items that may need your attention</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {dashboardData.recentActivity.some((o) => ['pending', 'processing', 'pending_delivery'].includes(o.status)) && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('library')}
                      className="text-left glass rounded-xl p-4 border border-yellow-500/30 bg-yellow-500/5 hover:border-yellow-500/50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <ClockIcon className="w-5 h-5 text-yellow-400 mt-0.5" />
                        <div>
                          <p className="font-semibold text-yellow-300">Pending Order Updates</p>
                          <p className="text-sm text-gray-300 mt-1">Track processing and delivery status from your library.</p>
                        </div>
                      </div>
                    </button>
                  )}

                  {dashboardData.recentActivity.some((o) => o.status === 'pending_delivery') && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('library')}
                      className="text-left glass rounded-xl p-4 border border-blue-500/30 bg-blue-500/5 hover:border-blue-500/50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <TruckIcon className="w-5 h-5 text-blue-400 mt-0.5" />
                        <div>
                          <p className="font-semibold text-blue-300">Manual Delivery In Progress</p>
                          <p className="text-sm text-gray-300 mt-1">One or more orders are awaiting seller delivery.</p>
                        </div>
                      </div>
                    </button>
                  )}

                  {!user?.isSeller && (() => {
                    const sellerApp = getSellerApplicationStatus()
                    if (sellerApp?.status === 'pending') {
                      return (
                        <div className="glass rounded-xl p-4 border border-yellow-500/30 bg-yellow-500/5">
                          <div className="flex items-start gap-3">
                            <ClipboardDocumentListIcon className="w-5 h-5 text-yellow-400 mt-0.5" />
                            <div>
                              <p className="font-semibold text-yellow-300">Seller Application Pending</p>
                              <p className="text-sm text-gray-300 mt-1">Your application is under review.</p>
                            </div>
                          </div>
                        </div>
                      )
                    }
                    if (sellerApp?.status === 'rejected') {
                      return (
                        <button
                          type="button"
                          onClick={() => setShowSellerApplicationModal(true)}
                          className="text-left glass rounded-xl p-4 border border-red-500/30 bg-red-500/5 hover:border-red-500/50 transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <XCircleIcon className="w-5 h-5 text-red-400 mt-0.5" />
                            <div>
                              <p className="font-semibold text-red-300">Seller Application Rejected</p>
                              <p className="text-sm text-gray-300 mt-1">{sellerApp.reason || 'Tap to submit a new application.'}</p>
                            </div>
                          </div>
                        </button>
                      )
                    }
                    return (
                      <button
                        type="button"
                        onClick={handleToggleSeller}
                        className="text-left glass rounded-xl p-4 border border-card-border hover:border-purple-500/50 transition-colors"
                      >
                        <div className="flex items-start gap-3">
                          <BuildingStorefrontIcon className="w-5 h-5 text-purple-300 mt-0.5" />
                          <div>
                            <p className="font-semibold text-white">Apply to Sell</p>
                            <p className="text-sm text-gray-400 mt-1">Start listing products as a seller.</p>
                          </div>
                        </div>
                      </button>
                    )
                  })()}

                  {user?.isSeller && (
                    <Link
                      href="/seller"
                      className="glass rounded-xl p-4 border border-card-border hover:border-purple-500/50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <BoltIcon className="w-5 h-5 text-purple-300 mt-0.5" />
                        <div>
                          <p className="font-semibold text-white">Check Seller Dashboard</p>
                          <p className="text-sm text-gray-400 mt-1">Review listings, orders, and payouts.</p>
                        </div>
                      </div>
                    </Link>
                  )}

                  {dashboardData.balance <= 0 && (
                    <Link
                      href="/wallet"
                      className="glass rounded-xl p-4 border border-cyan-400/30 bg-cyan-500/5 hover:border-cyan-400/50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <WalletIcon className="w-5 h-5 text-cyan-300 mt-0.5" />
                        <div>
                          <p className="font-semibold text-cyan-200">Wallet Balance Is Low</p>
                          <p className="text-sm text-gray-300 mt-1">Add funds to complete purchases faster.</p>
                        </div>
                      </div>
                    </Link>
                  )}
                </div>
              </div>

              {/* Recent Orders */}
              <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-5 gap-3">
                  <h2 className="text-xl sm:text-2xl font-bold">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('library')}
                    className="text-purple-300 hover:text-purple-200 text-sm inline-flex items-center gap-1"
                  >
                    View all <ArrowRightOnRectangleIcon className="w-4 h-4" />
                  </button>
                </div>
                {dashboardData.recentActivity.length > 0 ? (
                  <div className="space-y-3">
                    {dashboardData.recentActivity.slice(0, 5).map((activity, idx) => (
                      <div
                        key={activity.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 glass rounded-xl border border-card-border hover:border-purple-800/50 transition-all"
                        style={{ animationDelay: `${idx * 100}ms` }}
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center shrink-0">
                            <CubeIcon className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <p className="font-semibold">Order #{activity.id.slice(0, 8)}</p>
                            <p className="text-sm text-gray-400">{activity.items.map((i: any) => i.productTitle).join(', ')}</p>
                            <p className="text-xs text-gray-500 mt-1">{new Date(activity.createdAt).toLocaleDateString()} • {activity.status}</p>
                          </div>
                        </div>
                        <p className="text-lg font-bold text-green-400 sm:text-right">{convertPrice(activity.amount)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-10 text-gray-400">
                    <ClipboardDocumentListIcon className="w-14 h-14 mx-auto mb-3 text-gray-600" />
                    <p>No recent orders</p>
                  </div>
                )}
              </div>

              {/* Review Reminder */}
              {dashboardData.recentActivity.some((o) => o.status === 'completed') && (
                <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border bg-gradient-to-r from-amber-500/10 via-background to-background">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <StarIcon className="w-6 h-6 text-amber-300 mt-0.5" />
                      <div>
                        <h3 className="text-lg font-semibold text-white">Review Reminder</h3>
                        <p className="text-sm text-gray-300 mt-1">Share feedback on completed purchases from your library.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('library')}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-400/40 text-amber-200 hover:bg-amber-500/10 transition-colors w-fit"
                    >
                      <ShieldCheckIcon className="w-4 h-4" />
                      Leave a Review
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="glass rounded-2xl border border-card-border p-8 text-center text-gray-400">
              No dashboard data available yet.
            </div>
          )
        )}

        {activeTab === 'library' && (
          <LibraryTab onOpenDisputes={() => setActiveTab('disputes')} />
        )}
        {activeTab === 'withdrawals' && <WithdrawalsTab />}
        {activeTab === 'referrals' && <ReferralsTab />}
        {activeTab === 'disputes' && (
          <DisputesTab onSelectDispute={setSelectedDisputeId} />
        )}
        {activeTab === 'settings' && <SettingsTab />}
      </div>

      {/* Seller Application Modal */}
      {showSellerApplicationModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="glass rounded-2xl p-6 max-w-md w-full border border-purple-800/50">
            <h2 className="text-2xl font-bold mb-4">Apply to Become a Seller</h2>
            <p className="text-gray-400 mb-6 text-sm">
              Submit your application to start selling on our marketplace. Your application will be reviewed by our admin team.
            </p>
            <form
              onSubmit={handleSubmitSellerApplication}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-300">Business Name (Optional)</label>
                <input
                  type="text"
                  value={sellerApplicationData.businessName}
                  onChange={(e) => setSellerApplicationData({ ...sellerApplicationData, businessName: e.target.value })}
                  placeholder="Your business or store name"
                  className="w-full px-4 py-3 rounded-lg bg-[#1a1f2e] border border-gray-600 text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500"
                  maxLength={200}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-300">Business Description (Optional)</label>
                <textarea
                  value={sellerApplicationData.businessDescription}
                  onChange={(e) => setSellerApplicationData({ ...sellerApplicationData, businessDescription: e.target.value })}
                  placeholder="Tell us about what you plan to sell..."
                  className="w-full px-4 py-3 rounded-lg bg-[#1a1f2e] border border-gray-600 text-white placeholder:text-gray-500 focus:outline-none focus:border-purple-500 min-h-[100px] resize-none"
                  maxLength={2000}
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowSellerApplicationModal(false)}
                  className="flex-1 px-4 py-3 rounded-lg border border-gray-600 text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApplication}
                  className="flex-1 px-4 py-3 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {submittingApplication ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedDisputeId && (
        <DisputeDetailModal
          disputeId={selectedDisputeId}
          onClose={() => setSelectedDisputeId(null)}
        />
      )}
    </div>
  )
}

// Stat Card Component
function StatCard({ title, value, subtitle, icon: Icon, gradient }: {
  title: string
  value: string
  subtitle: string
  icon: any
  gradient: string
}) {
  return (
    <div className="glass rounded-2xl p-6 border border-card-border hover:border-purple-800/70 transition-all group">
      <div className="flex items-center justify-between mb-4">
        <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg`}>
          <Icon className="w-7 h-7 text-white" />
        </div>
      </div>
      <h3 className="text-sm text-gray-400 mb-1">{title}</h3>
      <p className="text-3xl font-bold mb-1">{value}</p>
      <p className="text-xs text-gray-500">{subtitle}</p>
    </div>
  )
}

// Library Tab Component
function LibraryTab({ onOpenDisputes }: { onOpenDisputes: () => void }) {
  const snackbar = useSnackbar()
  const { convertPrice } = useCurrencyStore()
  const [library, setLibrary] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({})
  const [copiedAll, setCopiedAll] = useState<Record<string, boolean>>({})
  const [disputeModal, setDisputeModal] = useState<{ orderId: string; itemId: string; productTitle: string } | null>(null)
  const [disputeReason, setDisputeReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reviewModal, setReviewModal] = useState<{ orderId: string; productId: string; productTitle: string } | null>(null)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)


  useEffect(() => {
    const controller = new AbortController()
    fetchLibrary(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchLibrary = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/library', { signal })
      if (!signal?.aborted) {
        setLibrary(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch library:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!disputeModal || !disputeReason.trim()) return

    setSubmitting(true)
    try {
      await api.post('/disputes', {
        orderId: disputeModal.orderId,
        orderItemId: disputeModal.itemId,
        reason: disputeReason,
      })
      snackbar.success('Dispute submitted! We\'ll review within 24-48 hours.')
      setDisputeModal(null)
      setDisputeReason('')
      fetchLibrary()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to submit dispute')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewModal) return

    setSubmittingReview(true)
    try {
      await api.post('/reviews', {
        orderId: reviewModal.orderId,
        productId: reviewModal.productId,
        rating: reviewRating,
        reviewText: reviewText.trim() || undefined,
      })
      snackbar.success('Review submitted successfully')
      setReviewModal(null)
      setReviewRating(5)
      setReviewText('')
      fetchLibrary()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to submit review')
    } finally {
      setSubmittingReview(false)
    }
  }

  const copyToClipboard = async (text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = text
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        textArea.remove()
      }
      snackbar.copied('Key')
    } catch (err) {
      snackbar.error('Copy failed - please copy manually')
    }
  }

  const toggleKeys = (itemId: string) => {
    setExpandedKeys((prev) => ({ ...prev, [itemId]: !prev[itemId] }))
  }

  const copyAllKeys = async (itemId: string, keys: Array<{ value: string }>) => {
    if (!keys || keys.length === 0) return
    const text = keys.map((k) => k.value).join('\n')

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = text
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        textArea.remove()
      }
      setCopiedAll((prev) => ({ ...prev, [itemId]: true }))
      setTimeout(() => setCopiedAll((prev) => ({ ...prev, [itemId]: false })), 1500)
    } catch {
      snackbar.error('Copy failed - please copy manually')
    }
  }

  if (loading) {
    return (
      <div className="animate-slide-up">
        <h2 className="text-3xl font-bold mb-6">My Library</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass rounded-2xl border border-card-border overflow-hidden animate-pulse">
              <div className="h-32 bg-white/5"></div>
              <div className="p-4 space-y-3">
                <div className="h-5 w-3/4 bg-white/5 rounded"></div>
                <div className="h-4 w-1/2 bg-white/5 rounded"></div>
                <div className="h-4 w-1/3 bg-white/5 rounded"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">My Library</h2>
      {library.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {library.map((item) => {
            const hasDispute = item.hasOpenDispute
            const isResolved = item.isResolved
            const isCancelled = item.orderStatus === 'cancelled_refunded' || item.status === 'cancelled_refunded'

            // Warranty Logic
            const warrantyExpiresAt = item.warrantyEndsAt ? new Date(item.warrantyEndsAt) : null
            const isWarrantyExpired = warrantyExpiresAt ? Date.now() > warrantyExpiresAt.getTime() : false
            const isWarrantyActive = !!warrantyExpiresAt && !isWarrantyExpired
            const daysLeft = warrantyExpiresAt
              ? Math.max(0, Math.ceil((warrantyExpiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
              : 0
            const isWarrantyNearExpiry = isWarrantyActive && daysLeft <= 3
            const canLeaveReview =
              item.orderStatus === 'completed' &&
              item.eligibleForReview &&
              item.isDelivered &&
              !item.hasReview
            const unitPrice = Number(item.price || 0)
            const quantity = Number(item.quantity || 0)
            const subtotal = unitPrice * quantity
            const platformFee = Number(item.platformFee ?? item.platform_fee ?? 0)
            const totalPaid = Number(item.totalPaid ?? item.totalAmount ?? (subtotal + platformFee))
            const keyList: Array<{ value: string; deliveredAt?: string }> = Array.isArray(item.keys) ? item.keys : []
            const hasManyKeys = keyList.length > 3
            const isExpanded = !!expandedKeys[item.id]
            const visibleKeyList = hasManyKeys && !isExpanded ? keyList.slice(0, 3) : keyList
            const hiddenCount = Math.max(0, keyList.length - 3)
            const canCopyAllKeys = item.isDelivered && keyList.length > 0


            return (
              <div key={item.id} className={`glass rounded-2xl p-6 border transition-all ${isResolved ? 'border-green-500/30' : hasDispute ? 'border-yellow-500/30' : 'border-card-border hover:border-purple-800/70'
                }`}>
                {/* Order ID Header */}
                <div className="flex items-center justify-between mb-3 pb-3 border-b border-card-border">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Order:</span>
                    <code className="text-xs font-mono text-gray-400 bg-white/5 px-2 py-1 rounded">
                      #{item.orderId?.slice(0, 8) || 'N/A'}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(item.orderId || '')}
                    className="text-xs text-gray-500 hover:text-white transition-colors"
                    title="Copy full Order ID"
                  >
                    Copy ID
                  </button>
                </div>

                {item.productImageUrl && (
                  <img src={item.productImageUrl} alt={item.productTitle} className="w-full h-48 object-cover rounded-xl mb-4" />
                )}
                <h3 className="font-bold text-lg mb-2">{item.productTitle}</h3>
                <p className="text-gray-400 text-sm mb-2">{item.category}</p>
                {/* Warranty Badge if active and delivered */}
                {item.deliveredAt && item.warrantyHours && (() => {
                  const deliveredTime = new Date(item.deliveredAt).getTime();
                  const expiryTime = deliveredTime + (item.warrantyHours * 3600000);
                  if (Date.now() < expiryTime) {
                    return (
                      <div className="mb-2">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-green-400 bg-green-400/10 px-2 py-0.5 rounded border border-green-400/20">
                          Warranty Active
                        </span>
                      </div>
                    )
                  }
                  return null;
                })()}

                <p className="text-sm mb-2">Seller: {item.seller.name}</p>
                <p className="text-sm text-gray-300 mb-1">Quantity: {item.quantity}</p>
                <p className="text-sm text-gray-500 mb-3">
                  Purchased: {new Date(item.purchaseDate).toLocaleDateString()}
                </p>

                {/* Cancelled Status Banner */}
                {isCancelled && (
                  <div className="mb-4 p-4 bg-red-500/10 rounded-lg border border-red-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <XCircleIcon className="w-5 h-5 text-red-400" />
                      <p className="text-xs font-semibold text-red-400 uppercase tracking-wide">Cancelled & Refunded</p>
                    </div>
                    {item.cancelReason && (
                      <p className="text-sm text-red-300">
                        Reason: {item.cancelReason}
                      </p>
                    )}
                    <p className="text-xs text-red-400/70 mt-2">
                      Full refund has been credited to your wallet.
                    </p>
                  </div>
                )}

                {/* Unified Delivery Card (AUTO + MANUAL) */}
                {!isCancelled && (
                  <div className="mb-4 p-4 bg-black/20 rounded-lg border border-card-border">
                    <div className="flex items-center gap-2 mb-2">
                      {item.deliveryType === 'MANUAL' ? (
                        <>
                          <TruckIcon className="w-4 h-4 text-gray-300" />
                          <p className="text-xs font-semibold text-gray-200 uppercase tracking-wide">
                            Manual Delivery
                          </p>
                        </>
                      ) : (
                        <>
                          <BoltIcon className="w-4 h-4 text-yellow-400" />
                          <p className="text-xs font-semibold text-yellow-300 uppercase tracking-wide">
                            Instant Delivery
                          </p>
                        </>
                      )}
                    </div>

                    {/* Check Delivery Status */}
                    {item.isDelivered ? (
                      <div>
                        <span className="px-3 py-1 bg-green-500/20 text-green-400 border border-green-500/30 rounded-lg text-sm font-medium flex items-center gap-2 w-fit">
                          <CheckCircleIcon className="w-4 h-4" />
                          Delivered
                        </span>
                        {item.deliveredAt && (
                          <p className="text-xs text-gray-500 mt-2">
                            Delivered on: {new Date(item.deliveredAt).toLocaleString()}
                          </p>
                        )}

                        {/* Content / Keys */}
                        <div className="mt-3 space-y-3">
                          {/* Manual Content */}
                          {item.deliveryContent && (
                            <div className="bg-black/30 p-4 rounded-lg border border-card-border">
                              <div className="flex justify-between items-start gap-4">
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide font-semibold">Delivery Content:</p>
                                  <pre className="text-sm text-white font-mono whitespace-pre-wrap break-words">{item.deliveryContent}</pre>
                                </div>
                                <button
                                  onClick={() => copyToClipboard(item.deliveryContent)}
                                  className="p-2 hover:bg-white/10 rounded-lg transition-colors text-gray-400 hover:text-white"
                                  title="Copy content"
                                >
                                  <ClipboardDocumentListIcon className="w-5 h-5" />
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Auto Keys */}
                          {item.keys && item.keys.length > 0 && (
                            <div className="rounded-lg border border-card-border bg-black/10 p-3">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-medium text-gray-200">
                                  Delivered Keys ({keyList.length})
                                </p>
                                <button
                                  type="button"
                                  onClick={() => copyAllKeys(item.id, keyList)}
                                  disabled={!canCopyAllKeys}
                                  className="text-xs px-2.5 py-1 rounded-md border border-card-border text-gray-300 hover:text-white hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                >
                                  {copiedAll[item.id] ? 'Copied!' : 'Copy All'}
                                </button>
                              </div>
                              <div
                                className="overflow-hidden transition-[max-height] duration-300 ease-in-out mt-2"
                                style={{
                                  maxHeight: hasManyKeys
                                    ? (isExpanded ? `${keyList.length * 58}px` : '174px')
                                    : `${Math.max(keyList.length, 1) * 58}px`
                                }}
                              >
                                <ul className="space-y-2">
                                  {visibleKeyList.map((key: any, idx: number) => (
                                    <li key={idx} className="p-2.5 rounded-md border border-card-border bg-black/20 flex items-center justify-between gap-3">
                                      <code className="text-sm text-green-400 font-mono break-all block flex-1 min-w-0">
                                        {key.value}
                                      </code>
                                      <button
                                        onClick={() => copyToClipboard(key.value)}
                                        className="flex-shrink-0 p-1.5 hover:bg-white/10 rounded transition-colors"
                                        title="Copy key"
                                      >
                                        <ClipboardDocumentListIcon className="w-4 h-4 text-gray-400 hover:text-white" />
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              {hasManyKeys && (
                                <button
                                  type="button"
                                  onClick={() => toggleKeys(item.id)}
                                  className="text-xs mt-2 text-gray-400 hover:text-white transition-colors underline-offset-2 hover:underline"
                                >
                                  {isExpanded ? 'Show Less' : `Show More (${hiddenCount} more)`}
                                </button>
                              )}
                            </div>
                          )}

                          {/* Fallback if delivered but no content (Edge case) */}
                          {!item.deliveryContent && (!item.keys || item.keys.length === 0) && (
                            <p className="text-xs text-gray-500 italic">No additional content. Delivery confirmed.</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* PENDING STATE */
                      <div>
                        <span className="px-3 py-1 bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 rounded-lg text-sm font-medium flex items-center gap-2 w-fit">
                          <ClockIcon className="w-4 h-4" />
                          Pending Delivery
                        </span>
                        <p className="text-xs text-gray-400 mt-2 italic">
                          {item.deliveryType === 'MANUAL'
                            ? "Seller will deliver your item shortly."
                            : "Processing your instant delivery..."}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Dispute Resolution Section */}
                {isResolved && (
                  <div className="mb-4 p-4 bg-green-500/10 rounded-lg border border-green-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-xs font-semibold text-green-400 uppercase tracking-wide">Dispute Resolved</p>
                    </div>
                    <p className="text-sm text-green-300">
                      {item.resolution || 'This dispute has been reviewed and resolved.'}
                    </p>
                    {item.resolvedAt && (
                      <p className="text-xs text-green-400/70 mt-2">
                        {new Date(item.resolvedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                )}

                {/* Pending Dispute Notice */}
                {hasDispute && !isResolved && (
                  <div
                    className="mb-4 p-3 bg-yellow-500/10 rounded-lg border border-yellow-500/30 cursor-pointer"
                    onClick={onOpenDisputes}
                  >
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-xs text-yellow-300">Dispute in progress</p>
                    </div>
                  </div>
                )}


                {/* Hide Report Issue if cancelled */}
                {
                  isCancelled && (
                    <div className="flex justify-end mt-4">
                      <span className="text-xs px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg border border-red-500/30">
                        Cancelled
                      </span>
                    </div>
                  )
                }
                {
                  !isCancelled && (
                    <div className="mt-4 space-y-3">
                      <div className="w-full p-4 rounded-lg border border-card-border bg-black/10 space-y-2 text-sm">
                        <p className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Payment Summary</p>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-400">Unit Price</span>
                          <span className="text-gray-200">{convertPrice(unitPrice)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-400">Quantity</span>
                          <span className="text-gray-200">{quantity}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-400">Subtotal</span>
                          <span className="text-gray-200">{convertPrice(subtotal)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-400">Platform Fee</span>
                          <span className="text-gray-200">{convertPrice(platformFee)}</span>
                        </div>
                        <div className="pt-3 mt-2 border-t border-card-border flex items-center justify-between">
                          <span className="font-semibold text-white">Total Paid</span>
                          <span className="text-xl font-bold text-white">{convertPrice(totalPaid)}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          {(() => {

                            // Check resolution first
                            if (isResolved) {
                              return (
                                <>
                                  <span className="text-xs px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg border border-green-500/30">
                                    ✓ Resolved
                                  </span>
                                  {isWarrantyActive && (
                                    <button
                                      onClick={() => setDisputeModal({ orderId: item.orderId, itemId: item.id, productTitle: item.productTitle })}
                                      className="text-xs px-3 py-1.5 bg-white/5 text-gray-200 hover:bg-white/10 rounded-lg border border-card-border transition-colors"
                                    >
                                      Report Issue
                                    </button>
                                  )}
                                </>
                              )
                            }

                            // Check pending dispute (Using Backend Boolean)
                            if (item.hasOpenDispute) {
                              return (
                                <button
                                  type="button"
                                  onClick={onOpenDisputes}
                                  className="text-xs px-3 py-1.5 bg-yellow-500/20 text-yellow-400 rounded-lg border border-yellow-500/30"
                                >
                                  ⏳ Dispute Open
                                </button>
                              )
                            }

                            if (!item.deliveredAt) {
                              // Only allow disputes for delivered items
                              return null
                            }

                            if (isWarrantyExpired) {
                              return (
                                <span className="text-xs px-3 py-1.5 bg-gray-500/20 text-gray-400 rounded-lg border border-gray-500/30 cursor-not-allowed" title={`Warranty expired on ${warrantyExpiresAt?.toLocaleString()}`}>
                                  Warranty Expired
                                </span>
                              )
                            }

                            return (
                              <button
                                onClick={() => setDisputeModal({ orderId: item.orderId, itemId: item.id, productTitle: item.productTitle })}
                                className="text-xs px-3 py-1.5 bg-white/5 text-gray-200 hover:bg-white/10 rounded-lg border border-card-border transition-colors"
                              >
                                Report Issue
                              </button>
                            )
                          })()}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {item.orderStatus === 'completed' && (
                            <>
                              {item.hasReview ? (
                                <span className="text-xs px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg border border-green-500/30">
                                  Reviewed
                                </span>
                              ) : canLeaveReview ? (
                                <button
                                  onClick={() => {
                                    setReviewModal({
                                      orderId: item.orderId,
                                      productId: item.productId,
                                      productTitle: item.productTitle,
                                    })
                                    setReviewRating(5)
                                    setReviewText('')
                                  }}
                                  className="text-xs px-3 py-1.5 bg-white/5 text-gray-200 hover:bg-white/10 rounded-lg border border-card-border transition-colors"
                                >
                                  Leave Review
                                </button>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                }

                {/* Warranty Info Footer */}
                {
                  !isCancelled && item.deliveredAt && warrantyExpiresAt && (
                    <div className="mt-4 pt-4 border-t border-card-border/50 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="text-gray-500 font-medium flex items-center gap-1.5">
                          <ShieldCheckIcon className="w-4 h-4" />
                          Warranty
                        </span>
                        {isWarrantyActive ? (
                          <span className={`font-medium ${isWarrantyNearExpiry ? 'text-amber-400' : 'text-emerald-400'}`}>
                            {isWarrantyNearExpiry ? 'Expiring Soon' : 'Active'}
                          </span>
                        ) : (
                          <span className="text-gray-500 font-medium">Expired</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600">Valid until</span>
                        <span className={isWarrantyActive ? 'text-gray-300' : 'text-gray-500'}>
                          {warrantyExpiresAt.toLocaleString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    </div>
                  )
                }
              </div>
            )
          })}
        </div >
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <BookOpenIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No purchased items yet</p>
        </div>
      )
      }

      {/* Dispute Modal */}
      {
        disputeModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
            <div className="glass rounded-2xl border border-card-border max-w-md w-full p-6 animate-fade-in">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-xl font-bold">Report an Issue</h3>
                  <p className="text-sm text-gray-400 mt-1">{disputeModal.productTitle}</p>
                </div>
                <button
                  onClick={() => setDisputeModal(null)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmitDispute}>
                <div className="mb-6">
                  <label className="block text-sm font-medium mb-2 text-gray-300">
                    What's the issue?
                  </label>
                  <textarea
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Please describe your issue in detail. For example: key doesn't work, wrong product, already redeemed, etc."
                    required
                    rows={5}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-white placeholder-gray-500 resize-none"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Our support team will review your dispute and respond within 24-48 hours.
                  </p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setDisputeModal(null)}
                    className="flex-1 py-3 border border-card-border rounded-lg hover:bg-card transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !disputeReason.trim()}
                    className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
                  >
                    {submitting ? 'Submitting...' : 'Submit Dispute'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }

      {reviewModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="glass rounded-2xl border border-card-border max-w-md w-full p-6 animate-fade-in">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-bold">Leave Review</h3>
                <p className="text-sm text-gray-400 mt-1">{reviewModal.productTitle}</p>
              </div>
              <button
                onClick={() => setReviewModal(null)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmitReview}>
              <div className="mb-4">
                <p className="text-sm font-medium mb-2 text-gray-300">Rating</p>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setReviewRating(value)}
                      className={`p-1 rounded ${reviewRating >= value ? 'text-yellow-400' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                      <StarIcon className={`w-6 h-6 ${reviewRating >= value ? 'fill-yellow-400' : ''}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium mb-2 text-gray-300">
                  Review (optional)
                </label>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-yellow-500 text-white placeholder-gray-500 resize-none"
                  placeholder="Share your experience with this product"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setReviewModal(null)}
                  className="flex-1 py-3 border border-card-border rounded-lg hover:bg-card transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="flex-1 py-3 bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div >
  )
}

// Withdrawals Tab Component
function WithdrawalsTab() {
  const MIN_WITHDRAWAL_AMOUNT = 20
  const snackbar = useSnackbar()
  const { user } = useAuthStore()
  const { confirmAction } = useConfirm()
  const { adminDefault, getAdminSymbol, convertPrice } = useCurrencyStore()
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [dataLoading, setDataLoading] = useState(true)
  const [cancelling, setCancelling] = useState<string | null>(null)

  useEffect(() => {
    fetchWithdrawals()
  }, [])

  const fetchWithdrawals = async () => {
    try {
      const res = await api.get('/withdrawals')
      setWithdrawals(res.data)
    } catch (error) {
      console.error('Failed to fetch withdrawals:', error)
    } finally {
      setDataLoading(false)
    }
  }

  const handleRequest = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    if (parseFloat(amount) < MIN_WITHDRAWAL_AMOUNT) {
      snackbar.error(`Minimum withdrawal amount is ${getAdminSymbol()}${MIN_WITHDRAWAL_AMOUNT}`)
      return
    }

    // 1. Check if bank details exist
    if (!user?.bankName || !user?.accountNumber || !user?.accountHolderName) {
      snackbar.error('Please complete your bank details in Settings before withdrawing.')
      return
    }

    // 2. Confirmation
    const result = await confirmAction({
      title: 'Confirm Withdrawal',
      description: `You are about to withdraw ${formatCurrency(Number(amount), adminDefault)} to your ${user.bankName} account (${maskAccountNumber(user.accountNumber)}). Is this correct?`,
      confirmText: 'Confirm Withdrawal',
      cancelText: 'Cancel',
      variant: 'info'
    })

    if (!result.confirmed) return

    setLoading(true)
    try {
      await api.post('/withdrawals', { amount: parseFloat(amount) })
      setAmount('')
      fetchWithdrawals()
      snackbar.success('Withdrawal requested! Funds reserved from balance.')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to request withdrawal')
    } finally {
      setLoading(false)
    }
  }

  const maskAccountNumber = (num: string) => {
    if (!num) return ''
    if (num.length <= 4) return num
    return '**** ' + num.slice(-4)
  }

  const handleCancel = async (id: string) => {
    const result = await confirmAction({
      title: 'Cancel Withdrawal?',
      description: 'The funds will be returned to your balance immediately.',
      confirmText: 'Yes, Cancel It',
      cancelText: 'Keep Pending',
      variant: 'warning'
    })

    if (!result.confirmed) return

    setCancelling(id)
    try {
      await api.post(`/withdrawals/${id}/cancel`)
      fetchWithdrawals()
      snackbar.success('Withdrawal cancelled. Funds returned to balance.')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to cancel withdrawal')
    } finally {
      setCancelling(null)
    }
  }

  if (dataLoading) {
    return (
      <div className="animate-slide-up space-y-6">
        <h2 className="text-3xl font-bold">Withdrawals</h2>
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse">
          <div className="h-6 w-48 bg-white/5 rounded mb-4"></div>
          <div className="h-4 w-full bg-white/5 rounded mb-4"></div>
          <div className="flex gap-4">
            <div className="flex-1 h-12 bg-white/5 rounded-lg"></div>
            <div className="h-12 w-40 bg-white/5 rounded-lg"></div>
          </div>
        </div>
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse">
          <div className="h-6 w-40 bg-white/5 rounded mb-4"></div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                <div className="h-4 w-24 bg-white/10 rounded"></div>
                <div className="h-4 w-20 bg-white/10 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up space-y-6">
      <h2 className="text-3xl font-bold">Withdrawals</h2>

      <div className="glass rounded-2xl p-6 border border-card-border">
        <h3 className="text-xl font-semibold mb-4">Request Withdrawal</h3>

        {!user?.bankName || !user?.accountNumber || !user?.accountHolderName ? (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl mb-6">
            <p className="text-amber-400 text-sm flex items-center gap-2">
              <InformationCircleIcon className="w-5 h-5" />
              Please set up your bank details in Settings before you can withdraw funds.
            </p>
          </div>
        ) : (
          <div className="relative overflow-hidden p-5 bg-gradient-to-br from-white/10 to-white/5 border border-card-border rounded-2xl mb-6 shadow-xl">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <BanknotesIcon className="w-16 h-16 text-purple-400" />
            </div>
            <p className="text-[10px] font-bold text-purple-400 uppercase tracking-[0.2em] mb-3">Bank Details</p>
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                  <BanknotesIcon className="w-4 h-4 text-purple-400" />
                </div>
                <p className="font-bold text-white text-lg">{user.bankName}</p>
              </div>

              <div className="space-y-1.5 pl-10">
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider">Account Number</p>
                  <p className="font-mono text-sm text-gray-300 tracking-wider">
                    {maskAccountNumber(user.accountNumber)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider">Account Holder</p>
                  <p className="text-sm font-semibold text-gray-200">{user.accountHolderName}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <p className="text-sm text-gray-400 mb-4">
          When you request a withdrawal, the funds will be reserved from your balance immediately.
          You can cancel pending withdrawals to return the funds to your balance.
        </p>
        <form onSubmit={handleRequest} className="flex flex-col sm:flex-row gap-4">
          <input
            type="number"
            step="0.01"
            min={MIN_WITHDRAWAL_AMOUNT}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Amount (${adminDefault})`}
            required
            className="flex-1 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
          />
          <button
            type="submit"
            disabled={loading || !user?.bankName || !amount || parseFloat(amount) < MIN_WITHDRAWAL_AMOUNT}
            className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50"
          >
            {loading ? 'Requesting...' : 'Request Withdrawal'}
          </button>
        </form>
        <p className="text-xs text-gray-500 mt-2">
          Minimum withdrawal is {getAdminSymbol()}{MIN_WITHDRAWAL_AMOUNT}.
        </p>
      </div>

      {withdrawals.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xl font-semibold">Withdrawal History</h3>
          {withdrawals.map((w) => (
            <div key={w.id} className={`glass rounded-xl p-4 border ${w.status === 'pending' ? 'border-yellow-500/30' :
              w.status === 'completed' ? 'border-green-500/30' :
                w.status === 'rejected' ? 'border-red-500/30' :
                  'border-card-border'
              }`}>
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex-1">
                  <p className="font-semibold text-lg">{convertPrice(Number(w.amount))}</p>
                  <p className="text-sm text-gray-400">
                    {new Date(w.createdAt).toLocaleDateString()}
                  </p>
                  {w.reason && (
                    <p className="text-sm text-red-400 mt-2">
                      {w.status === 'rejected' ? 'Rejected: ' : ''}{w.reason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-4 py-2 rounded-lg text-sm font-medium ${w.status === 'completed' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                    w.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                      w.status === 'rejected' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                        w.status === 'cancelled' ? 'bg-gray-500/20 text-gray-400 border border-gray-500/30' :
                          'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                    }`}>
                    {w.status}
                  </span>
                  {w.status === 'pending' && (
                    <button
                      onClick={() => handleCancel(w.id)}
                      disabled={cancelling === w.id}
                      className="px-3 py-2 text-sm bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {cancelling === w.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  )
}

// Referrals Tab Component
function ReferralsTab() {
  const snackbar = useSnackbar()
  const user = useAuthStore((state) => state.user)
  const { getAdminSymbol, convertPrice } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    try {
      const res = await api.get('/referrals/stats')
      setStats(res.data)
    } catch (error) {
      console.error('Failed to fetch referral stats:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="animate-slide-up space-y-6">
        <h2 className="text-3xl font-bold">Referrals</h2>
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse">
          <div className="h-6 w-48 bg-white/5 rounded mb-4"></div>
          <div className="flex items-center gap-4">
            <div className="h-14 w-48 bg-white/5 rounded-xl"></div>
            <div className="h-14 w-24 bg-white/5 rounded-xl"></div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
          <div className="glass rounded-2xl p-6 border border-card-border">
            <div className="h-4 w-24 bg-white/5 rounded mb-2"></div>
            <div className="h-10 w-16 bg-white/5 rounded"></div>
          </div>
          <div className="glass rounded-2xl p-6 border border-card-border">
            <div className="h-4 w-28 bg-white/5 rounded mb-2"></div>
            <div className="h-10 w-24 bg-white/5 rounded"></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up space-y-6">
      <h2 className="text-3xl font-bold">Referrals</h2>
      <div className="glass rounded-2xl p-6 border border-card-border">
        <h3 className="text-xl font-semibold mb-4">Your Referral Code</h3>
        <div className="flex items-center gap-4">
          <code className="bg-white/5 px-6 py-4 rounded-xl text-xl font-mono border border-card-border">
            {stats?.referralCode || user?.referralCode}
          </code>
          <button
            onClick={() => {
              navigator.clipboard.writeText(stats?.referralCode || user?.referralCode || '')
              snackbar.copied('Referral code')
            }}
            className="px-6 py-4 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-xl font-medium transition-all"
          >
            Copy
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass rounded-2xl p-6 border border-card-border">
          <h3 className="text-gray-400 text-sm mb-2">Total Referrals</h3>
          <p className="text-3xl sm:text-4xl font-bold">{stats?.referralCount || 0}</p>
        </div>
        <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
          <h3 className="text-gray-400 text-sm mb-2">Total Earnings</h3>
          <p className="text-3xl sm:text-4xl font-bold text-green-400">
            {convertPrice(stats?.totalEarnings || 0)}
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-xl font-semibold mb-4">Referred Users</h3>
        {stats?.referredUsers && stats.referredUsers.length > 0 ? (
          <div className="space-y-3">
            {stats.referredUsers.map((ref: any) => (
              <div key={ref.id} className="glass rounded-xl p-4 border border-card-border">
                <p className="font-semibold">{ref.firstName} {ref.lastName}</p>
                <p className="text-sm text-gray-400">{ref.email}</p>
                <p className="text-sm text-gray-500 mt-2">
                  Joined: {new Date(ref.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 glass rounded-2xl border border-card-border">
            <GiftIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
            <p className="text-gray-400">No referrals yet</p>
          </div>
        )}
      </div>
    </div>
  )
}

// Disputes Tab Component
function DisputesTab({ onSelectDispute }: { onSelectDispute: (id: string) => void }) {
  const user = useAuthStore((state) => state.user)
  const [disputes, setDisputes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDisputes()
  }, [])

  const fetchDisputes = async () => {
    try {
      const res = await api.get('/disputes?view=buyer')
      setDisputes(res.data)
    } catch (error) {
      console.error('Failed to fetch disputes:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="animate-slide-up space-y-4">
        <h2 className="text-3xl font-bold mb-6">Disputes</h2>
        {[1, 2, 3].map(i => (
          <div key={i} className="h-48 glass rounded-2xl border border-card-border animate-pulse"></div>
        ))}
      </div>
    )
  }

  const getStatusStyles = (status: string) => {
    if (status === 'resolved_by_admin' || status === 'resolved_by_seller') {
      return {
        badgeClass: 'bg-green-500/20 text-green-400 border border-green-500/30',
        label: '✓ Resolved'
      }
    }
    if (status === 'open') {
      return {
        badgeClass: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
        label: '⏳ Open'
      }
    }
    if (status === 'seller_responded') {
      return {
        badgeClass: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
        label: '💬 Seller Responded'
      }
    }
    if (status === 'awaiting_buyer_confirmation') {
      return {
        badgeClass: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
        label: '⏳ Awaiting Your Confirmation'
      }
    }
    if (status === 'escalated') {
      return {
        badgeClass: 'bg-red-500/20 text-red-400 border border-red-500/30',
        label: '⚠ Escalated'
      }
    }
    return {
      badgeClass: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
      label: status
    }
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Disputes</h2>
      {disputes.length > 0 ? (
        <div className="space-y-4">
          {disputes.map((dispute) => {
            const statusStyles = getStatusStyles(dispute.status)
            const isResolved = dispute.status === 'resolved_by_admin' || dispute.status === 'resolved_by_seller'
            return (
              <div key={dispute.id} className={`glass rounded-2xl p-6 border ${isResolved ? 'border-green-500/30' : 'border-card-border'
                }`}>
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between gap-3 mb-4">
                  <div>
                    <p className="font-semibold text-lg">Order #{dispute.orderId.slice(0, 8)}</p>
                    {dispute.orderItem?.product ? (
                      <p className="text-sm text-gray-400">{dispute.orderItem.product.title}</p>
                    ) : dispute.order?.items?.[0]?.product && (
                      <p className="text-sm text-gray-400">{dispute.order.items[0].product.title}</p>
                    )}
                  </div>
                  <span className={`px-4 py-2 rounded-lg text-sm font-medium h-fit ${statusStyles.badgeClass}`}>
                    {statusStyles.label}
                  </span>
                </div>

                {/* Your Issue */}
                <div className="mb-4 p-4 bg-white/5 rounded-lg border border-card-border">
                  <p className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wide">Your Issue</p>
                  <p className="text-gray-300">{dispute.reason}</p>
                </div>

                {/* Resolution - Prominent display when resolved */}
                {isResolved && (
                  <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/30">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm font-semibold text-green-400 uppercase tracking-wide">Resolution</p>
                    </div>
                    <p className="text-green-300 mb-2">
                      {dispute.resolution || 'This dispute has been reviewed and resolved.'}
                    </p>
                    {dispute.resolvedAt && (
                      <p className="text-xs text-green-400/70">
                        Resolved on {new Date(dispute.resolvedAt).toLocaleDateString()} at {new Date(dispute.resolvedAt).toLocaleTimeString()}
                      </p>
                    )}
                  </div>
                )}

                {/* Pending message for open disputes */}
                {dispute.status === 'open' && (
                  <div className="p-4 bg-yellow-500/10 rounded-lg border border-yellow-500/30">
                    <div className="flex items-center gap-2">
                      <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-sm text-yellow-300">
                        Your dispute is being reviewed. We'll respond within 24-48 hours.
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex justify-end">
                  <button
                    onClick={() => onSelectDispute(dispute.id)}
                    className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
                  >
                    View Details / Reply
                  </button>
                </div>

                {/* Footer */}
                <div className="flex justify-between items-center mt-4 pt-4 border-t border-card-border text-sm text-gray-500">
                  <span>Submitted: {new Date(dispute.createdAt).toLocaleDateString()}</span>
                  {dispute.seller && (
                    <span>Seller: {dispute.seller.firstName} {dispute.seller.lastName}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <InformationCircleIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400 mb-2">No disputes</p>
          <p className="text-sm text-gray-500">
            If you have an issue with a purchase, go to your Library and click "Report Issue" on the item.
          </p>
        </div>
      )}
    </div>
  )
}

// Settings Tab Component
function SettingsTab() {
  const snackbar = useSnackbar()
  const { user, updateUser } = useAuthStore()
  const [formData, setFormData] = useState({
    email: user?.email || '',
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phoneNumber: user?.phoneNumber || '',

    bankName: user?.bankName || '',
    accountHolderName: user?.accountHolderName || '',
    accountNumber: user?.accountNumber || '',
  })
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [loading, setLoading] = useState(false)
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    // Always fetch fresh profile from server so phone/bank fields are never stale
    api.get('/auth/me')
      .then((res) => {
        const fresh = res.data
        updateUser(fresh)
        setFormData({
          email: fresh.email || '',
          firstName: fresh.firstName || '',
          lastName: fresh.lastName || '',
          phoneNumber: fresh.phoneNumber || '',
          bankName: fresh.bankName || '',
          accountHolderName: fresh.accountHolderName || '',
          accountNumber: fresh.accountNumber || '',
        })
      })
      .catch(console.error)
      .finally(() => setDataLoading(false))
  }, [])

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.put('/auth/profile', formData)
      updateUser(res.data)
      snackbar.success('Your profile has been updated')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      snackbar.error('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      await api.put('/auth/password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      })
      snackbar.success('Password changed successfully')
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to change password')
    } finally {
      setLoading(false)
    }
  }

  if (dataLoading) {
    return (
      <div className="animate-slide-up space-y-6">
        <h2 className="text-3xl font-bold">Settings</h2>
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse space-y-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-32 bg-white/5 rounded"></div>
              <div className="h-12 w-full bg-white/5 rounded-lg"></div>
            </div>
          ))}
          <div className="h-12 w-32 bg-white/5 rounded-lg"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up space-y-6">
      <h2 className="text-3xl font-bold">Settings</h2>

      <div className="space-y-6">
        <div className="glass rounded-2xl p-6 border border-card-border">
          <h3 className="text-xl font-semibold mb-6">Profile Settings</h3>
          <form
            onSubmit={handleProfileUpdate}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Email</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">First Name</label>
              <input
                type="text"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Last Name</label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Phone Number</label>
              <input
                type="text"
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="e.g. +60123456789"
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>

            <div className="pt-6 border-t border-card-border/50">
              <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <BanknotesIcon className="w-5 h-5 text-purple-400" />
                Withdrawal Bank Details
              </h4>
              <p className="text-sm text-gray-400 mb-6">
                These details will be used for all your withdrawal requests. Ensure they are accurate.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Bank Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Maybank, CIMB, etc."
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Account Holder Name</label>
                  <input
                    type="text"
                    placeholder="As shown on bank statement"
                    value={formData.accountHolderName}
                    onChange={(e) => setFormData({ ...formData, accountHolderName: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
                  />
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2 text-gray-300">Account Number</label>
                <input
                  type="text"
                  placeholder="Enter full account number"
                  value={formData.accountNumber}
                  onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50 inline-flex items-center gap-2"
            >
              {loading && <InlineSpinner />}
              Update Profile
            </button>
          </form>
        </div>

        <div className="glass rounded-2xl p-6 border border-card-border">
          <h3 className="text-xl font-semibold mb-6">Change Password</h3>
          <form
            onSubmit={handlePasswordChange}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Current Password</label>
              <input
                type="password"
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">New Password</label>
              <input
                type="password"
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Confirm New Password</label>
              <input
                type="password"
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50 inline-flex items-center gap-2"
            >
              {loading && <InlineSpinner />}
              Change Password
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
