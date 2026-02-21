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

// Compact stat card - clean, minimal
function SellerStatCard({ title, value, icon: Icon }: {
  title: string
  value: string
  icon: any
  gradient?: string
}) {
  return (
    <div className="rounded-xl p-4 border border-card-border bg-card/50">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500 mb-1">{title}</p>
          <p className="text-lg font-semibold text-white truncate">{value}</p>
        </div>
        <div className="w-9 h-9 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
          <Icon className="w-4 h-4 text-gray-400" />
        </div>
      </div>
    </div>
  )
}

// Dashboard tab: Wallet + Recent Orders + Quick Actions
function DashboardTab({
  dashboardData,
  convertPrice,
  setActiveTab,
}: {
  dashboardData: any
  convertPrice: (amount: number) => string
  setActiveTab: (tab: string) => void
}) {
  const [recentOrders, setRecentOrders] = useState<any[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    api.get('/seller/orders', { signal: controller.signal })
      .then(res => setRecentOrders((res.data || []).slice(0, 5)))
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setOrdersLoading(false) })
    return () => controller.abort()
  }, [])

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Wallet + Quick Actions row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Compact Wallet - medium size */}
        <div className="glass rounded-xl border border-card-border p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
              <WalletIcon className="w-5 h-5 text-purple-400" />
            </div>
            <h3 className="font-semibold text-white">Wallet</h3>
          </div>
          <div className="space-y-3 mb-4">
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Available Balance</span>
              <span className="font-semibold text-white">{convertPrice(Number(dashboardData.availableBalance))}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Money on Hold</span>
              <span className="font-semibold text-amber-400">{convertPrice(Number(dashboardData.moneyOnHold))}</span>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('withdrawals')}
            className="w-full py-2.5 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors"
          >
            Request Withdrawal
          </button>
        </div>

        {/* Quick Actions */}
        <div className="lg:col-span-2 glass rounded-xl border border-card-border p-6">
          <h3 className="font-semibold text-white mb-4">Quick Actions</h3>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setActiveTab('listings')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-card-border hover:border-purple-500/50 hover:bg-purple-500/10 text-gray-300 hover:text-white transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              Create Listing
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-card-border hover:border-purple-500/50 hover:bg-purple-500/10 text-gray-300 hover:text-white transition-colors"
            >
              <ShoppingBagIcon className="w-4 h-4" />
              View Orders
            </button>
            <button
              onClick={() => setActiveTab('withdrawals')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-card-border hover:border-purple-500/50 hover:bg-purple-500/10 text-gray-300 hover:text-white transition-colors"
            >
              <WalletIcon className="w-4 h-4" />
              Withdrawals
            </button>
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="glass rounded-xl border border-card-border overflow-hidden">
        <div className="px-6 py-4 border-b border-card-border flex items-center justify-between">
          <h3 className="font-semibold text-white">Recent Orders</h3>
          <button
            onClick={() => setActiveTab('orders')}
            className="text-sm text-purple-400 hover:text-purple-300 font-medium"
          >
            View all
          </button>
        </div>
        <div className="overflow-x-auto">
          {ordersLoading ? (
            <div className="p-8 space-y-3 animate-pulse">
              {[1, 2, 3].map(i => <div key={i} className="h-12 bg-white/5 rounded-lg" />)}
            </div>
          ) : recentOrders.length > 0 ? (
            <table className="w-full text-left text-sm">
              <thead className="bg-white/5">
                <tr>
                  <th className="px-6 py-3 font-medium text-gray-400">Order</th>
                  <th className="px-6 py-3 font-medium text-gray-400">Buyer</th>
                  <th className="px-6 py-3 font-medium text-gray-400">Amount</th>
                  <th className="px-6 py-3 font-medium text-gray-400">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3 font-mono text-gray-300">#{order.id.slice(0, 8)}</td>
                    <td className="px-6 py-3 text-gray-300">{order.buyer?.firstName} {order.buyer?.lastName}</td>
                    <td className="px-6 py-3 font-semibold text-green-400">{convertPrice(Number(order.sellerAmount || 0))}</td>
                    <td className="px-6 py-3">
                      <span className="capitalize text-gray-400">{order.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-12 text-center text-gray-500">No orders yet</div>
          )}
        </div>
      </div>
    </div>
  )
}

function ListingsTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { user } = useAuthStore()
  const { convertPrice, getAdminSymbol, getConvertedAmount } = useCurrencyStore()
  const { categories, fetchCategories } = useCategoryStore()
  const [listings, setListings] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showFormModal, setShowFormModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'draft' | 'disabled'>('all')

  // Enhanced Key Upload State
  const [showKeyUpload, setShowKeyUpload] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [manageKeysProduct, setManageKeysProduct] = useState<any>(null)

  const [keyText, setKeyText] = useState('')
  const [uploadingKeys, setUploadingKeys] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [autoFormat, setAutoFormat] = useState(false)
  const [previewStats, setPreviewStats] = useState({
    total: 0,
    valid: 0,
    duplicates: 0,
    lines: [] as string[]
  })

  const [formSaving, setFormSaving] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    categoryId: '',
    imageUrl: '',
    region: 'Global',
    deliveryText: '',
    regionText: '',
    deliveryType: 'AUTO' as 'AUTO' | 'MANUAL',
    manualStock: 0,
    warrantyDays: 1,
    requireEmail: false,
    requireWhatsapp: false,
    requireContactAfterPayment: false,
    contactInstruction: '',
  })


  useEffect(() => {
    const controller = new AbortController()
    fetchListings(controller.signal)
    fetchCategories()
    return () => controller.abort()
  }, [fetchCategories])


  // Process keys whenever text or auto-format changes
  useEffect(() => {
    if (!showKeyUpload) return

    let lines = keyText.split(/\r?\n/)

    if (autoFormat) {
      lines = lines.map(l => l.trim()).filter(l => l)
    }

    // Identify duplicates within current input (client-side only)
    const seen = new Set()
    const duplicates = new Set()
    const validLines = []

    // We only count duplicates for non-empty lines
    const contentLines = lines.filter(l => l.trim().length > 0)

    for (const line of contentLines) {
      const normalized = line.trim()
      if (seen.has(normalized)) {
        duplicates.add(normalized)
      } else {
        seen.add(normalized)
        validLines.push(normalized)
      }
    }

    setPreviewStats({
      total: contentLines.length,
      valid: validLines.length,
      duplicates: contentLines.length - validLines.length,
      lines: contentLines
    })
  }, [keyText, autoFormat, showKeyUpload])

  const fetchListings = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/listings', { signal })
      if (!signal?.aborted) {
        setListings(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch listings:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }




  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormSaving(true)
    try {
      const payload: any = {
        title: formData.title,
        price: parseFloat(formData.price), // Raw display-currency amount; backend normalizes to USD
        categoryId: formData.categoryId,
        description: formData.description || null,
        imageUrl: formData.imageUrl || null, // Allow clearing image by sending null
        region: formData.region || 'Global',
        deliveryText: formData.deliveryText || null,
        regionText: formData.regionText || null,
        deliveryType: formData.deliveryType,
        manualStock: formData.deliveryType === 'MANUAL' ? formData.manualStock : 0,
        warrantyHours: (formData.warrantyDays || 0) * 24,
        requireEmail: formData.requireEmail,
        requireWhatsapp: formData.requireWhatsapp,
        requireContactAfterPayment: formData.requireContactAfterPayment,
        contactInstruction: formData.contactInstruction || null,
      }

      if (editing) {
        await api.put(`/products/${editing.id}`, payload)
        snackbar.success('Product updated successfully')
      } else {
        await api.post('/products', payload)
        snackbar.success('Product created successfully')
      }
      setShowFormModal(false)
      setEditing(null)
      resetForm()
      fetchListings()
    } catch (error: any) {
      handleError(error, 'Failed to save product')
    } finally {
      setFormSaving(false)
    }
  }

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      price: '',
      categoryId: '',
      imageUrl: '',
      region: 'Global',
      deliveryText: '',
      regionText: '',
      deliveryType: 'AUTO',
      manualStock: 0,
      warrantyDays: 1,
      requireEmail: false,
      requireWhatsapp: false,
      requireContactAfterPayment: false,
      contactInstruction: '',
    })
  }

  const handleError = (error: any, defaultMsg: string) => {
    const errorMsg = error.response?.data?.error ||
      error.response?.data?.errors?.[0]?.msg ||
      error.message ||
      defaultMsg
    snackbar.error(errorMsg)
  }

  const handleEdit = (product: any) => {
    setEditing(product)
    setFormData({
      title: product.title,
      description: product.description || '',
      price: getConvertedAmount(Number(product.price)).toFixed(2),
      categoryId: product.categoryId,
      imageUrl: product.imageUrl || '',
      region: product.region || 'Global',
      deliveryText: product.deliveryText || '',
      regionText: product.regionText || '',
      deliveryType: product.deliveryType || 'AUTO',
      manualStock: product.manualStock || 0,
      warrantyDays: Math.floor((product.warrantyHours || 0) / 24),
      requireEmail: !!product.requireEmail,
      requireWhatsapp: !!product.requireWhatsapp,
      requireContactAfterPayment: !!product.requireContactAfterPayment,
      contactInstruction: product.contactInstruction || '',
    })
    setShowFormModal(true)
  }

  const handleUploadKeys = (product: any) => {
    setSelectedProduct(product)
    setKeyText('')
    setAutoFormat(false)
    setShowKeyUpload(true)
  }

  const handleManageKeys = (product: any) => {
    setManageKeysProduct(product)
  }

  // Drag and Drop Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0]
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        const text = await file.text()
        setKeyText(prev => {
          const separator = prev && !prev.endsWith('\n') ? '\n' : ''
          return prev + separator + text
        })
        snackbar.success('File loaded successfully')
      } else {
        snackbar.error('Only .txt files are supported')
      }
    }
  }

  const handleKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct || !keyText.trim()) return

    const keysToUpload = autoFormat
      ? previewStats.lines.join('\n')
      : keyText

    setUploadingKeys(true)
    try {
      const res = await api.post(`/products/${selectedProduct.id}/keys`, {
        keys: keysToUpload,
      })

      const inserted = new Set(res.data.insertedKeys || [])
      const currentLines = keyText.split(/\r?\n/)
      const remainingLines = currentLines.filter(line => {
        const trimmed = line.trim()
        return trimmed.length > 0 && !inserted.has(trimmed)
      })

      const newText = remainingLines.join('\n')
      setKeyText(newText)

      if (newText.length === 0) {
        snackbar.success(res.data.message || 'All keys uploaded!')
        setShowKeyUpload(false)
        setSelectedProduct(null)
      } else {
        snackbar.success(`Uploaded ${res.data.inserted}. ${res.data.skipped} duplicates skipped. Check remaining items.`)
      }

      fetchListings() // Refresh to update stock
    } catch (error: any) {
      handleError(error, 'Failed to upload keys')
    } finally {
      setUploadingKeys(false)
    }
  }

  const handleArchive = async (product: any) => {
    const result = await confirmAction({
      title: 'Archive Listing',
      description: 'The listing will be hidden from the store but kept in your history for existing orders.',
      confirmText: 'Archive Listing',
      variant: 'info'
    })

    if (!result.confirmed) return

    try {
      const res = await api.delete(`/products/${product.id}?mode=archive`)
      snackbar.success(res.data.message || 'Listing archived')
      fetchListings()
    } catch (error: any) {
      handleError(error, 'Failed to archive listing')
    }
  }

  const handlePermanentDelete = async (product: any) => {
    const result = await confirmAction({
      title: 'Permanently Delete',
      description: 'This will completely wipe the listing and its keys. This action cannot be undone!',
      confirmText: 'Delete Forever',
      variant: 'danger'
    })

    if (!result.confirmed) return

    try {
      const res = await api.delete(`/products/${product.id}?mode=permanent`)
      snackbar.success(res.data.message || 'Listing deleted permanently')
      setListings(prev => prev.filter(l => l.id !== product.id))
    } catch (error: any) {
      handleError(error, 'Failed to delete listing')
    }
  }

  const handleToggleActive = async (product: any) => {
    const willEnable = !product.isActive
    if (!willEnable) {
      const result = await confirmAction({
        title: 'Disable Listing',
        description: 'This listing will be hidden from buyers until you enable it again.',
        confirmText: 'Disable Listing',
        cancelText: 'Cancel',
        variant: 'warning',
      })

      if (!result.confirmed) return
    }

    try {
      await api.put(`/products/${product.id}`, { isActive: willEnable })
      snackbar.success(willEnable ? 'Listing enabled' : 'Listing disabled')
      setListings(prev => prev.map(l => l.id === product.id ? { ...l, isActive: willEnable } : l))
    } catch (error: any) {
      handleError(error, 'Failed to update listing')
    }
  }

  const getListingStatus = (listing: any) => {
    if (listing.isDeleted) return { label: 'Draft', className: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
    if (!listing.isActive) return { label: 'Disabled', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' }
    return { label: 'Active', className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' }
  }

  const filteredListings = listings.filter((l) => {
    if (statusFilter === 'active') return l.isActive && !l.isDeleted
    if (statusFilter === 'disabled') return !l.isActive && !l.isDeleted
    if (statusFilter === 'draft') return l.isDeleted
    return true
  })

  return (
    <div className="animate-slide-up">
      {/* Section header + Create button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-white">My Listings</h2>
        <button
          onClick={() => { setShowFormModal(true); setEditing(null); resetForm() }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors"
        >
          <PlusIcon className="w-4 h-4" />
          Create Listing
        </button>
      </div>

      {/* Filter + Table - full width (form in modal) */}
      <div className="glass rounded-xl border border-card-border overflow-hidden">
        <div className="px-6 py-4 border-b border-card-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            {(['all', 'active', 'draft', 'disabled'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${statusFilter === f
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
              <div className="p-8 space-y-4 animate-pulse">
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} className="h-12 bg-white/5 rounded-lg" />
                ))}
              </div>
            ) : filteredListings.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-white/5">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Product</th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Stock</th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Price</th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Sales</th>
                      <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-card-border">
                    {filteredListings.map((listing) => {
                      const status = getListingStatus(listing)
                      return (
                        <tr key={listing.id} className="hover:bg-white/[0.02] transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {listing.imageUrl ? (
                                <img src={listing.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                                  <ClipboardDocumentListIcon className="w-5 h-5 text-gray-500" />
                                </div>
                              )}
                              <span className="font-medium text-white truncate max-w-[140px] sm:max-w-[200px]">{listing.title}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-medium border ${status.className}`}>
                              {status.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-300">{listing.stock ?? 0}</td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-purple-400">{convertPrice(Number(listing.price))}</span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-400">{listing._count?.orderItems ?? 0}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleEdit(listing)}
                                disabled={listing.isDeleted}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${listing.isDeleted
                                  ? 'text-gray-600 border-gray-700 cursor-not-allowed'
                                  : 'text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20'
                                  }`}
                                title="Edit listing"
                              >
                                Edit
                              </button>
                              {!listing.isDeleted && (
                                <button
                                  onClick={() => handleToggleActive(listing)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${listing.isActive
                                    ? 'text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                                    : 'text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                                    }`}
                                  title={listing.isActive ? 'Disable listing' : 'Enable listing'}
                                >
                                  {listing.isActive ? 'Disable' : 'Enable'}
                                </button>
                              )}
                              <button
                                onClick={() => handleUploadKeys(listing)}
                                disabled={listing.isDeleted || listing.deliveryType === 'MANUAL'}
                                title={listing.deliveryType === 'MANUAL' ? 'Manual delivery - no keys' : 'Upload keys'}
                                className={`p-2 rounded-lg transition-colors ${listing.isDeleted || listing.deliveryType === 'MANUAL'
                                  ? 'text-gray-600 cursor-not-allowed'
                                  : 'text-cyan-400 hover:bg-cyan-500/20'
                                  }`}
                              >
                                <PlusIcon className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleManageKeys(listing)}
                                className="p-2 rounded-lg text-blue-400 hover:bg-blue-500/20 transition-colors"
                                title="Manage keys"
                              >
                                <Squares2X2Icon className="w-4 h-4" />
                              </button>
                              {listing.isDeleted ? (
                                <button
                                  onClick={() => handlePermanentDelete(listing)}
                                  className="p-2 rounded-lg text-red-400 hover:bg-red-500/20 transition-colors"
                                  title="Delete forever"
                                >
                                  <TrashIcon className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleArchive(listing)}
                                  className="p-2 rounded-lg text-gray-400 hover:bg-gray-500/20 transition-colors"
                                  title="Archive"
                                >
                                  <NoSymbolIcon className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-16 px-4">
                <ClipboardDocumentListIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
                <p className="text-gray-400 mb-2">
                  {listings.length === 0 ? 'No listings yet' : 'No listings match this filter'}
                </p>
                {listings.length === 0 && (
                  <button
                    onClick={() => { setShowFormModal(true); setEditing(null); resetForm() }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-purple-400 hover:text-purple-300 border border-purple-500/30 hover:border-purple-500/50 transition-colors"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Create your first listing
                  </button>
                )}
              </div>
            )}
        </div>

      {/* Create/Edit Form Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
        >
          <div
            className="glass rounded-xl border border-card-border w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 border-b border-card-border flex items-center justify-between flex-shrink-0">
              <h3 className="text-lg font-semibold text-white">
                {editing ? 'Edit Product' : 'Create Product'}
              </h3>
              <button
                type="button"
                onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-y-auto">
              <div className="p-4 sm:p-6 space-y-6">
                {/* Basic Info */}
                <section className="space-y-4">
                  <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider border-b border-card-border pb-2">Basic Info</h4>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Title</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      required
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-white placeholder-gray-500"
                      placeholder="Product title"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Description</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 resize-none"
                      rows={3}
                      placeholder="Describe your product..."
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Category</label>
                    <select
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                      required
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
                    >
                      <option value="">Select category</option>
                      {categories.map((cat: any) => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Image URL</label>
                    <input
                      type="url"
                      value={formData.imageUrl}
                      onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                      placeholder="https://..."
                    />
                  </div>
                </section>

                {/* Pricing & Warranty */}
                <section className="space-y-4 pt-4 border-t border-card-border/50 rounded-xl bg-white/[0.02] p-3">
                  <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider border-b border-card-border pb-2">Pricing & Warranty</h4>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Price ({getAdminSymbol()})</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      required
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Warranty (days)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={formData.warrantyDays}
                        onChange={(e) => {
                          const val = parseInt(e.target.value)
                          setFormData({ ...formData, warrantyDays: isNaN(val) ? 0 : val })
                        }}
                        className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white pr-14"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm">days</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Set to 0 for no warranty. Default: 1 day.</p>
                  </div>
                  <div className="rounded-xl p-3 bg-purple-900/20 border border-purple-500/20">
                    <p className="text-xs text-gray-400">
                      <span className="text-purple-400 font-semibold">Stock:</span> {formData.deliveryType === 'AUTO'
                        ? 'Calculated from uploaded keys. Add keys after creating.'
                        : 'Set manually for Manual delivery.'}
                    </p>
                  </div>
                </section>

                {/* Delivery Settings */}
                <section className="space-y-4 pt-4 border-t border-card-border/50 rounded-xl bg-white/[0.02] p-3">
                  <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider border-b border-card-border pb-2">Delivery Settings</h4>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Delivery Type</label>
                    <select
                      value={formData.deliveryType}
                      onChange={(e) => setFormData({ ...formData, deliveryType: e.target.value as 'AUTO' | 'MANUAL' })}
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
                    >
                      <option value="AUTO">Auto (Digital Keys)</option>
                      <option value="MANUAL">Manual Delivery</option>
                    </select>
                  </div>
                  {formData.deliveryType === 'MANUAL' && (
                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                      <label className="block text-sm font-medium mb-2 text-gray-300">Manual Stock</label>
                      <input
                        type="number"
                        min="0"
                        value={formData.manualStock}
                        onChange={(e) => setFormData({ ...formData, manualStock: parseInt(e.target.value) || 0 })}
                        required
                        className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Delivery Text (optional)</label>
                    <input
                      type="text"
                      value={formData.deliveryText}
                      onChange={(e) => setFormData({ ...formData, deliveryText: e.target.value })}
                      placeholder="e.g. Instant digital delivery"
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                    />
                  </div>
                </section>

                {/* Buyer Requirements */}
                <section className="space-y-4 pt-4 border-t border-card-border/50 rounded-xl bg-white/[0.02] p-3">
                  <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider border-b border-card-border pb-2">Buyer Requirements</h4>
                  <label className="flex items-start gap-3 rounded-xl border border-card-border bg-white/[0.02] p-3 cursor-pointer hover:border-purple-500/40 transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.requireEmail}
                      onChange={(e) => setFormData({ ...formData, requireEmail: e.target.checked })}
                      className="mt-1 h-4 w-4 rounded border-card-border bg-white/5"
                    />
                    <div>
                      <p className="text-sm font-medium text-white">Require buyer email confirmation</p>
                      <p className="text-xs text-gray-500 mt-1">Buyer must provide a valid email during checkout.</p>
                    </div>
                  </label>
                  <label className="flex items-start gap-3 rounded-xl border border-card-border bg-white/[0.02] p-3 cursor-pointer hover:border-purple-500/40 transition-colors">
                    <input
                      type="checkbox"
                      checked={formData.requireWhatsapp}
                      onChange={(e) => setFormData({ ...formData, requireWhatsapp: e.target.checked })}
                      className="mt-1 h-4 w-4 rounded border-card-border bg-white/5"
                    />
                    <div>
                      <p className="text-sm font-medium text-white">Require buyer WhatsApp number</p>
                      <p className="text-xs text-gray-500 mt-1">Buyer must provide WhatsApp in E.164 format (e.g. +60123456789).</p>
                    </div>
                  </label>
                  <div className="rounded-xl border border-card-border bg-white/[0.02] p-3">
                    <p className="text-sm font-medium text-white mb-2">When to collect required contact</p>
                    <label className="flex items-center gap-2 text-sm text-gray-300 mb-2 cursor-pointer">
                      <input
                        type="radio"
                        name="requireContactTiming"
                        checked={!formData.requireContactAfterPayment}
                        onChange={() => setFormData({ ...formData, requireContactAfterPayment: false })}
                        className="h-4 w-4"
                      />
                      Require contact BEFORE payment
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                      <input
                        type="radio"
                        name="requireContactTiming"
                        checked={formData.requireContactAfterPayment}
                        onChange={() => setFormData({ ...formData, requireContactAfterPayment: true })}
                        className="h-4 w-4"
                      />
                      Require contact AFTER payment
                    </label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Custom Instruction (optional)</label>
                    <textarea
                      value={formData.contactInstruction}
                      onChange={(e) => setFormData({ ...formData, contactInstruction: e.target.value })}
                      placeholder="Example: Please include the same WhatsApp used for your purchase."
                      rows={3}
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Region Text (optional)</label>
                    <input
                      type="text"
                      value={formData.regionText}
                      onChange={(e) => setFormData({ ...formData, regionText: e.target.value })}
                      placeholder="e.g. Global, Malaysia"
                      className="w-full px-4 py-2.5 bg-white/5 border border-card-border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                    />
                  </div>
                </section>
              </div>

              {/* Form actions - sticky at bottom */}
              <div className="p-4 sm:p-6 pt-4 border-t border-card-border flex-shrink-0 flex flex-wrap gap-3 bg-background/30">
                <button
                  type="submit"
                  disabled={formSaving}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-medium text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  {formSaving ? (
                    <>
                      <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Saving...
                    </>
                  ) : (
                    editing ? 'Update Product' : 'Create Product'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-medium text-gray-300 border border-card-border hover:border-gray-500 hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enhanced Key Upload Modal */}
      {showKeyUpload && selectedProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-card-border max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">Upload Keys / Accounts</h3>
              <button
                onClick={() => {
                  setShowKeyUpload(false)
                  setSelectedProduct(null)
                  setKeyText('')
                }}
                className="text-gray-400 hover:text-white"
              >
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>

            <div className="mb-4">
              <p className="text-sm text-gray-400 mb-2">
                Product: <span className="text-white font-semibold">{selectedProduct.title}</span>
              </p>
              <p className="text-xs text-gray-500">
                Enter one key or account per line. Use the tools below to format or clean your list.
                <br />
                <span className="text-purple-400 font-semibold">Account format:</span> user:password or email:password
              </p>
            </div>

            <form
              onSubmit={handleKeySubmit}
              className="space-y-4"
            >
              <div
                className={`relative rounded-lg transition-all ${dragActive ? 'ring-2 ring-purple-500 scale-[1.01]' : ''}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                {/* Tools Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 p-2 bg-white/5 rounded-t-lg border border-card-border border-b-0">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoFormat}
                        onChange={(e) => setAutoFormat(e.target.checked)}
                        className="rounded border-gray-600 bg-gray-700 text-purple-600 focus:ring-purple-500"
                      />
                      <span>Auto-format (Trim & Skip Empty)</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setKeyText('')}
                      className="text-xs px-2 py-1 bg-white/5 hover:bg-white/10 rounded text-gray-400 hover:text-white transition-colors"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    value={keyText}
                    onChange={(e) => setKeyText(e.target.value)}
                    placeholder={dragActive ? "Drop .txt file here..." : "Paste keys here or drag and drop a .txt file...\n\nKEY-12345-ABCDE\nuser@example.com:password123"}
                    className={`w-full px-4 py-3 bg-white/5 border border-card-border rounded-b-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white font-mono text-sm min-h-[200px] ${dragActive ? 'bg-purple-500/10' : ''}`}
                    required
                  />
                  {dragActive && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-b-lg backdrop-blur-sm pointer-events-none">
                      <p className="text-white font-bold text-lg">Drop .txt file to load</p>
                    </div>
                  )}
                </div>

                {/* Footer Stats */}
                <div className="mt-2 flex flex-wrap gap-4 text-xs">
                  <span className="text-gray-400">
                    Total: <span className="text-white">{previewStats.total}</span>
                  </span>
                  <span className="text-green-400">
                    Valid: {previewStats.valid}
                  </span>
                  {previewStats.duplicates > 0 && (
                    <span className="text-orange-400 flex items-center gap-1">
                      <InformationCircleIcon className="w-3 h-3" />
                      Duplicates: {previewStats.duplicates}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={uploadingKeys || !keyText.trim()}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploadingKeys ? 'Uploading...' : `Upload ${previewStats.valid} Keys / Accounts`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowKeyUpload(false)
                    setSelectedProduct(null)
                    setKeyText('')
                  }}
                  className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg font-medium transition-all"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Keys Modal */}
      {manageKeysProduct && (
        <ManageKeysModal
          product={manageKeysProduct}
          onClose={() => {
            setManageKeysProduct(null)
            fetchListings() // Refresh stock when closing management modal
          }}
          isAdmin={user?.isAdmin}
        />
      )}
    </div>
  )
}

function ManageKeysModal({ product, onClose, isAdmin }: { product: any, onClose: () => void, isAdmin?: boolean }) {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [keys, setKeys] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingKey, setEditingKey] = useState<any>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | 'available' | 'sold'>('all')
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [deletingSold, setDeletingSold] = useState(false)

  // Edit Form
  const [editValue, setEditValue] = useState('')
  const [editStatus, setEditStatus] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchKeys(controller.signal)
    return () => controller.abort()
  }, [product])

  const fetchKeys = async (signal?: AbortSignal) => {
    try {
      const res = await api.get(`/products/${product.id}/keys`, { signal })
      if (!signal?.aborted) {
        setKeys(res.data)
        setSelectedIds((prev) => prev.filter((id) => res.data.some((k: any) => k.id === id)))
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch keys', error)
        snackbar.error('Failed to load keys')
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  const filteredItems = keys.filter((item) => {
    if (filter === 'available') return item.status === 'available'
    if (filter === 'sold') return item.status === 'sold'
    return true
  })

  const allVisibleSelected = filteredItems.length > 0 && filteredItems.every((item) => selectedIds.includes(item.id))

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredItems.some((item) => item.id === id)))
      return
    }
    const visibleIds = filteredItems.map((item) => item.id)
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
  }

  const handleDeleteKey = async (keyId: string) => {
    const result = await confirmAction({
      title: 'Delete Key',
      description: 'Are you sure you want to delete this key? This cannot be undone.',
      confirmText: 'Delete Key',
      variant: 'danger'
    })

    if (!result.confirmed) return

    try {
      await api.delete(`/keys/${keyId}`)
      snackbar.success('Key deleted successfully')
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete key')
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return

    const result = await confirmAction({
      title: 'Delete Selected Keys',
      description: `Delete ${selectedIds.length} selected key(s)? This cannot be undone.`,
      confirmText: 'Delete Selected',
      variant: 'danger'
    })

    if (!result.confirmed) return

    setBulkDeleting(true)
    try {
      const res = await api.delete('/inventory/bulk-delete', {
        data: { ids: selectedIds }
      })
      snackbar.success(res.data?.message || `Deleted ${selectedIds.length} key(s)`)
      setSelectedIds([])
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete selected keys')
    } finally {
      setBulkDeleting(false)
    }
  }

  const handleDeleteAllSold = async () => {
    const soldCount = keys.filter((k) => k.status === 'sold').length
    if (soldCount === 0) {
      snackbar.warning('No sold keys to delete')
      return
    }

    const result = await confirmAction({
      title: 'Delete All Sold Keys',
      description: `Delete all sold keys (${soldCount}) for this product?`,
      confirmText: 'Delete Sold Keys',
      variant: 'danger'
    })

    if (!result.confirmed) return

    setDeletingSold(true)
    try {
      const res = await api.delete('/inventory/delete-sold', {
        data: { productId: product.id }
      })
      snackbar.success(res.data?.message || `Deleted ${res.data?.deleted || 0} sold key(s)`)
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete sold keys')
    } finally {
      setDeletingSold(false)
    }
  }

  const startEdit = (key: any) => {
    setEditingKey(key)
    setEditValue(key.keyValue)
    setEditStatus(key.status)
  }

  const saveEdit = async () => {
    try {
      await api.put(`/keys/${editingKey.id}`, {
        keyValue: editValue,
        status: editStatus
      })
      snackbar.success('Key updated successfully')
      setEditingKey(null)
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update key')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="glass rounded-2xl p-6 border border-card-border max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-6 flex-shrink-0">
          <div>
            <h3 className="text-xl font-semibold">Manage Inventory</h3>
            <p className="text-sm text-gray-400">{product.title}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {editingKey ? (
          <div className="flex-1 overflow-y-auto mb-4">
            <div className="bg-white/5 p-4 rounded-xl border border-card-border">
              <h4 className="font-semibold mb-4 text-purple-400">Edit Key (Admin)</h4>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Value</label>
                  <input
                    type="text"
                    value={editValue}
                    onChange={e => setEditValue(e.target.value)}
                    className="w-full px-3 py-2 bg-black/20 border border-gray-600 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-black/20 border border-gray-600 rounded text-white"
                  >
                    <option value="available">Available</option>
                    <option value="sold">Sold</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>
                <div className="flex gap-2 justify-end mt-4">
                  <button onClick={() => setEditingKey(null)} className="px-4 py-2 hover:bg-white/10 rounded">Cancel</button>
                  <button onClick={saveEdit} className="px-4 py-2 bg-purple-600 rounded">Save Changes</button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto min-h-0">
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : keys.length === 0 ? (
              <div className="text-center py-8 text-gray-500">No keys uploaded yet.</div>
            ) : (
              <>
                <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="inline-flex rounded-lg border border-card-border overflow-hidden">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'available', label: 'Available' },
                      { id: 'sold', label: 'Sold' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id as 'all' | 'available' | 'sold')}
                        className={`px-3 py-2 text-sm transition-colors ${filter === tab.id
                          ? 'bg-purple-600/30 text-purple-300'
                          : 'bg-white/5 text-gray-400 hover:text-white'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      disabled={selectedIds.length === 0 || bulkDeleting}
                      className="px-3 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed text-red-400 border border-red-500/30 text-sm"
                    >
                      {bulkDeleting ? 'Deleting...' : `Delete Selected (${selectedIds.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteAllSold}
                      disabled={deletingSold}
                      className="px-3 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 disabled:opacity-50 disabled:cursor-not-allowed text-red-300 border border-red-600/40 text-sm"
                    >
                      {deletingSold ? 'Deleting...' : 'Delete All Sold'}
                    </button>
                  </div>
                </div>

                {filteredItems.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No items found.</div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-white/5 sticky top-0 backdrop-blur-md">
                      <tr>
                        <th className="p-3 text-sm font-medium text-gray-400 w-12">
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={handleSelectAllVisible}
                            className="w-4 h-4 rounded border-card-border bg-black/20"
                          />
                        </th>
                        <th className="p-3 text-sm font-medium text-gray-400">Value (Masked)</th>
                        <th className="p-3 text-sm font-medium text-gray-400">Status</th>
                        <th className="p-3 text-sm font-medium text-gray-400">Added</th>
                        <th className="p-3 text-sm font-medium text-gray-400 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {filteredItems.map((key) => (
                        <tr key={key.id} className="hover:bg-white/5 transition-colors">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(key.id)}
                              onChange={() => toggleSelect(key.id)}
                              className="w-4 h-4 rounded border-card-border bg-black/20"
                            />
                          </td>
                          <td className="p-3 font-mono text-sm max-w-xs truncate" title={isAdmin ? key.keyValue : 'Masked'}>
                            {key.keyValue}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-1 rounded text-xs font-medium border ${key.status === 'available' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                              key.status === 'sold' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                                'bg-gray-500/10 text-gray-400 border-gray-500/20'
                              }`}>
                              {key.status}
                            </span>
                          </td>
                          <td className="p-3 text-sm text-gray-500">
                            {new Date(key.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex justify-end gap-2">
                              {isAdmin && (
                                <button
                                  onClick={() => startEdit(key)}
                                  className="p-1 text-blue-400 hover:bg-blue-400/10 rounded"
                                  title="Edit (Admin)"
                                >
                                  <PencilIcon className="w-4 h-4" />
                                </button>
                              )}
                              {/* Delete button: Visible if Admin OR (Seller & Available) */}
                              {(isAdmin || key.status === 'available') ? (
                                <button
                                  onClick={() => handleDeleteKey(key.id)}
                                  className="p-1 text-red-400 hover:bg-red-400/10 rounded"
                                  title="Delete"
                                >
                                  <TrashIcon className="w-4 h-4" />
                                </button>
                              ) : (
                                <span className="p-1 w-6 inline-block"></span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function OrdersTab() {
  const [orders, setOrders] = useState<any[]>([])
  const { convertPrice } = useCurrencyStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetchOrders(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchOrders = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/orders', { signal })
      if (!signal?.aborted) {
        setOrders(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch orders:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Sales Orders</h2>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="glass rounded-2xl p-6 border border-card-border">
              <div className="flex justify-between mb-4">
                <div>
                  <p className="font-semibold text-lg">Order #{order.id.slice(0, 8)}</p>
                  <p className="text-sm text-gray-400">
                    Buyer: {order.buyer.firstName} {order.buyer.lastName}
                  </p>
                  {order.buyerContactEmail && (
                    <p className="text-sm text-gray-400">
                      Buyer Email: <span className="text-gray-200">{order.buyerContactEmail}</span>
                    </p>
                  )}
                  {order.buyerWhatsapp && (
                    <p className="text-sm text-gray-400">
                      Buyer WhatsApp: <span className="text-gray-200">{order.buyerWhatsapp}</span>
                    </p>
                  )}
                  <p className="text-sm text-gray-400">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-green-400">
                    {convertPrice(Number(order.sellerAmount))}
                  </p>
                  <p className="text-sm text-gray-400 capitalize">{order.status}</p>
                </div>
              </div>
              <div className="space-y-2">
                {order.items.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-sm p-2 glass rounded-lg">
                    <span>{item.product.title} x {item.quantity}</span>
                    <span className="font-semibold">{convertPrice(Number(item.price))}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <ShoppingBagIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No orders yet</p>
        </div>
      )}
    </div>
  )
}

function ManualOrdersTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [orders, setOrders] = useState<any[]>([])
  const { convertPrice } = useCurrencyStore()
  const [loading, setLoading] = useState(true)
  const [deliveringId, setDeliveringId] = useState<string | null>(null)

  // Modal State
  const [showDeliverModal, setShowDeliverModal] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<any>(null)
  const [selectedItem, setSelectedItem] = useState<any>(null)
  const [deliveryContent, setDeliveryContent] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchManualOrders(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchManualOrders = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/manual-orders', { signal })
      if (!signal?.aborted) {
        setOrders(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch manual orders:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  const openDeliverModal = (item: any) => {
    setSelectedItem(item)
    setDeliveryContent('')
    setShowDeliverModal(true)
  }

  const openCancelModal = (order: any) => {
    setSelectedOrder(order)
    setCancelReason('')
    setShowCancelModal(true)
  }

  const submitDelivery = async () => {
    if (!selectedItem || !deliveryContent.trim()) return

    try {
      setDeliveringId(selectedItem.id)
      await api.post(`/seller/order-items/${selectedItem.id}/deliver`, {
        content: deliveryContent
      })
      snackbar.success('Item delivered successfully!')
      setShowDeliverModal(false)
      setSelectedItem(null)
      fetchManualOrders()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to deliver item')
    } finally {
      setDeliveringId(null)
    }
  }

  const submitCancellation = async () => {
    if (!selectedOrder || !cancelReason.trim()) return

    const confirmation = await confirmAction({
      title: 'Cancel Order & Refund Buyer?',
      description: 'This will cancel the order and refund the buyer 100%. This action cannot be undone.',
      variant: 'danger',
      confirmText: 'Yes, Cancel & Refund',
      cancelText: 'Keep Order',
    })
    if (!confirmation.confirmed) return

    try {
      setCancellingId(selectedOrder.id)
      await api.post(`/orders/${selectedOrder.id}/cancel-manual`, {
        reason: cancelReason
      })
      snackbar.success('Order cancelled and refunded successfully')
      setShowCancelModal(false)
      setSelectedOrder(null)
      fetchManualOrders()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to cancel order')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Manual Orders</h2>
      <p className="text-gray-400 mb-6">
        Orders from products set to "Manual Delivery". Click "Deliver to Buyer" to send the item details.
      </p>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((item) => (
            <div key={item.id} className="glass rounded-2xl p-6 border border-card-border hover:border-purple-800/50 transition-all">
              <div className="flex flex-col lg:flex-row justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="px-3 py-1 bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 rounded-lg text-sm font-medium">
                      Pending Delivery
                    </span>
                    <span className="text-sm text-gray-500">Item #{item.id.slice(-6)}</span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xl font-bold text-purple-300">
                      {item.product?.title}
                    </p>
                    <p className="text-gray-300">
                      <span className="text-gray-500">Buyer:</span>{' '}
                      {item.order?.buyer?.firstName} {item.order?.buyer?.lastName} ({item.order?.buyer?.email})
                    </p>
                    {item.order?.buyerContactEmail && (
                      <p className="text-gray-300">
                        <span className="text-gray-500">Buyer Email:</span> {item.order.buyerContactEmail}
                      </p>
                    )}
                    {item.order?.buyerWhatsapp && (
                      <p className="text-gray-300">
                        <span className="text-gray-500">Buyer WhatsApp:</span> {item.order.buyerWhatsapp}
                      </p>
                    )}
                    <p className="text-gray-300">
                      <span className="text-gray-500">Quantity:</span> {item.quantity}
                    </p>
                    <p className="text-gray-300">
                      <span className="text-gray-500">Price:</span>{' '}
                      {convertPrice(Number(item.price))}
                    </p>
                    <p className="text-gray-500 text-sm">
                      Ordered: {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <button
                    onClick={() => openCancelModal(item.order)}
                    disabled={deliveringId === item.id || cancellingId === item.orderId}
                    className="w-full sm:w-auto px-4 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <XMarkIcon className="w-5 h-5" />
                    Cancel Order
                  </button>
                  <button
                    onClick={() => openDeliverModal(item)}
                    disabled={deliveringId === item.id || cancellingId === item.orderId}
                    className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-700 hover:from-green-700 hover:to-emerald-800 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <TruckIcon className="w-5 h-5" />
                    Deliver Item
                  </button>

                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <TruckIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No pending manual orders</p>
        </div>
      )}

      {/* Delivery Content Modal */}
      {showDeliverModal && selectedItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-card-border max-w-lg w-full">
            <h3 className="text-xl font-bold mb-4">Deliver: {selectedItem.product?.title}</h3>
            <p className="text-sm text-gray-400 mb-2">Order #{selectedItem.orderId.slice(0, 8)}</p>
            <p className="text-gray-300 mb-4 text-sm">
              Enter the content you want to send to the buyer (e.g. download links, account credentials, codes).
            </p>
            <div className="mb-6">
              <textarea
                value={deliveryContent}
                onChange={(e) => setDeliveryContent(e.target.value)}
                placeholder="Enter delivery content here..."
                className="w-full h-48 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 resize-none font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeliverModal(false)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={submitDelivery}
                disabled={!deliveryContent.trim() || deliveringId === selectedItem.id}
                className="px-6 py-2 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium disabled:opacity-50"
              >
                {deliveringId === selectedItem.id ? 'Sending...' : 'Send DeliveryContent'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation Modal */}
      {showCancelModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-red-500/30 max-w-lg w-full">
            <h3 className="text-xl font-bold mb-4 text-red-400">Cancel Order #{selectedOrder.id.slice(0, 8)}</h3>
            <p className="text-gray-300 mb-4 text-sm">
              Are you sure you want to cancel this order? <br />
              The buyer will be <span className="text-white font-bold">refunded 100%</span> of their payment. This action cannot be undone.
            </p>
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2 text-gray-400">Reason for Cancellation</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Out of stock, pricing error..."
                className="w-full h-32 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-white placeholder-gray-500 resize-none"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg"
              >
                Back
              </button>
              <button
                onClick={submitCancellation}
                disabled={!cancelReason.trim() || cancellingId === selectedOrder.id}
                className="px-6 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 rounded-lg font-medium disabled:opacity-50 flex items-center gap-2"
              >
                {cancellingId === selectedOrder.id ? (
                  <>Processing...</>
                ) : (
                  <>
                    <XMarkIcon className="w-5 h-5" />
                    Confirm Cancel & Refund
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function DisputesTab() {
  const [disputes, setDisputes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchDisputes(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchDisputes = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/disputes?view=seller', { signal })
      if (!signal?.aborted) {
        setDisputes(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch disputes:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Disputes</h2>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : disputes.length > 0 ? (
        <div className="space-y-4">
          {disputes.map((dispute) => (
            <div key={dispute.id} className="glass rounded-2xl p-6 border border-card-border">
              <div className="flex justify-between mb-4">
                <p className="font-semibold text-lg">Order #{dispute.orderId.slice(0, 8)}</p>
                <span className={`px-4 py-2 rounded-lg text-sm font-medium ${dispute.status === 'resolved' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                  dispute.status === 'open' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                    'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                  }`}>
                  {dispute.status}
                </span>
              </div>
              <p className="text-gray-300 mb-2">{dispute.reason}</p>
              {dispute.resolution && (
                <div className="mt-4 p-4 bg-purple-500/10 border border-purple-500/30 rounded-lg">
                  <p className="text-sm text-purple-300">
                    <strong>Resolution:</strong> {dispute.resolution}
                  </p>
                </div>
              )}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setSelectedDisputeId(dispute.id)}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
                >
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <InformationCircleIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No disputes</p>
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

function WithdrawalsTab() {
  const MIN_WITHDRAWAL_AMOUNT = 20
  const snackbar = useSnackbar()
  const { user } = useAuthStore()
  const { confirmAction } = useConfirm()
  const { convertPrice } = useCurrencyStore()
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [balance, setBalance] = useState<number>(0)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(false)
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    Promise.allSettled([
      fetchWithdrawals(controller.signal),
      fetchBalance(controller.signal)
    ]).finally(() => {
      if (!controller.signal.aborted) {
        setDataLoading(false)
      }
    })

    return () => controller.abort()
  }, [])


  const fetchBalance = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/wallet/balance', { signal })
      if (!signal?.aborted) {
        setBalance(Number(res.data.balance))
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch balance:', error)
      }
    }
  }


  const fetchWithdrawals = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/withdrawals', { signal })
      if (!signal?.aborted) {
        setWithdrawals(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch withdrawals:', error)
      }
    }
  }


  const handleRequest = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    if (parseFloat(amount) < MIN_WITHDRAWAL_AMOUNT) {
      snackbar.error(`Minimum withdrawal amount is RM${MIN_WITHDRAWAL_AMOUNT}`)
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
      description: `You are about to withdraw ${convertPrice(Number(amount))} to your ${user.bankName} account (${maskAccountNumber(user.accountNumber)}). Is this correct?`,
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
      fetchBalance() // Refresh balance after withdrawal request
      snackbar.success('Withdrawal requested')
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

  if (dataLoading) {
    return (
      <div className="animate-slide-up space-y-6">
        <h2 className="text-3xl font-bold">Withdrawals</h2>
        <div className="glass rounded-2xl p-6 border-2 border-purple-800/50 animate-pulse">
          <div className="flex items-center justify-between">
            <div>
              <div className="h-4 w-28 bg-white/5 rounded mb-2"></div>
              <div className="h-10 w-32 bg-white/5 rounded mb-2"></div>
              <div className="h-3 w-64 bg-white/5 rounded"></div>
            </div>
            <div className="w-16 h-16 rounded-full bg-white/5"></div>
          </div>
        </div>
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse">
          <div className="h-6 w-40 bg-white/5 rounded mb-4"></div>
          <div className="h-12 w-full bg-white/5 rounded-lg mb-4"></div>
          <div className="h-12 w-full bg-white/5 rounded-lg"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-slide-up space-y-6">
      <h2 className="text-3xl font-bold">Withdrawals</h2>

      {/* Balance Display */}
      <div className="glass rounded-2xl p-6 border-2 border-purple-800/50 bg-gradient-to-br from-purple-950/50 to-purple-900/30">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-400 mb-2">Available Balance</p>
            <p className="text-3xl sm:text-4xl font-bold text-purple-400 mb-2">
              {convertPrice(balance)}
            </p>
            <p className="text-xs sm:text-sm text-gray-500">
              Funds from sales are automatically added to your wallet balance. You can withdraw any amount up to your available balance.
            </p>
          </div>
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center shadow-lg">
            <WalletIcon className="w-8 h-8 text-white" />
          </div>
        </div>
      </div>

      {/* Request Withdrawal Form */}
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
          <div className="relative overflow-hidden p-5 bg-gradient-to-br from-white/10 to-white/5 border border-card-border rounded-2xl mb-6 shadow-xl text-white">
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
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Withdrawal Amount</label>
            <div className="flex gap-4">
              <input
                type="number"
                step="0.01"
                min={MIN_WITHDRAWAL_AMOUNT}
                max={balance}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Max: ${convertPrice(balance)}`}
                required
                className="flex-1 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
              <button
                type="button"
                onClick={() => setAmount(balance.toFixed(2))}
                className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg font-medium transition-all text-sm"
              >
                Max
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Minimum RM{MIN_WITHDRAWAL_AMOUNT}. You can withdraw up to {convertPrice(balance)}
            </p>
          </div>
          <button
            type="submit"
            disabled={loading || !amount || parseFloat(amount) > balance || parseFloat(amount) < MIN_WITHDRAWAL_AMOUNT || !user?.bankName}
            className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Requesting...' : 'Request Withdrawal'}
          </button>
        </form>
      </div>

      <div className="space-y-3">
        {withdrawals.map((w) => (
          <div key={w.id} className="glass rounded-xl p-4 flex justify-between items-center border border-card-border">
            <div>
              <p className="font-semibold text-lg">{convertPrice(Number(w.amount))}</p>
              <p className="text-sm text-gray-400">
                {new Date(w.createdAt).toLocaleDateString()}
              </p>
            </div>
            <span className={`px-4 py-2 rounded-lg text-sm font-medium ${w.status === 'completed' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
              w.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                'bg-red-500/20 text-red-400 border border-red-500/30'
              }`}>
              {w.status}
            </span>
          </div>
        ))}
      </div>
    </div >
  )
}

function SettingsTab({ onSettingsUpdate }: { onSettingsUpdate?: () => Promise<void> }) {
  const snackbar = useSnackbar()
  const { user, updateUser } = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState({
    businessName: '',
    businessDescription: '',
    contactEmail: '',
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
  })

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const res = await api.get('/seller/settings')
      setSettings({
        businessName: res.data.businessName || '',
        businessDescription: res.data.businessDescription || '',
        contactEmail: res.data.contactEmail || '',
        bankName: res.data.bankName || '',
        accountHolderName: res.data.accountHolderName || '',
        accountNumber: res.data.accountNumber || '',
      })
    } catch (error) {
      console.error('Failed to fetch settings:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.put('/seller/settings', settings)

      // Update local state with response
      setSettings({
        businessName: res.data.businessName || '',
        businessDescription: res.data.businessDescription || '',
        contactEmail: res.data.contactEmail || '',
        bankName: res.data.bankName || '',
        accountHolderName: res.data.accountHolderName || '',
        accountNumber: res.data.accountNumber || '',
      })

      // Sync with global auth state
      if (updateUser) {
        updateUser(res.data)
      }

      snackbar.success('Settings saved!')

      // Refresh dashboard in background after alert (don't wait for it or show errors)
      if (onSettingsUpdate) {
        // Use setTimeout to ensure alert is shown first, then refresh happens in background
        setTimeout(() => {
          onSettingsUpdate().catch((error) => {
            // Silently handle refresh errors - settings are already saved
            console.error('Failed to refresh dashboard:', error)
          })
        }, 100)
      }
    } catch (error: any) {
      console.error('Save settings error:', error)
      snackbar.error(error.response?.data?.error || 'Failed to save settings')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-2xl sm:text-3xl font-bold mb-6">Seller Settings</h2>

      {loading && !settings.businessName ? (
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse space-y-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-32 bg-white/5 rounded"></div>
              <div className="h-12 w-full bg-white/5 rounded-lg"></div>
            </div>
          ))}
          <div className="h-12 w-full bg-white/5 rounded-lg pt-6"></div>
        </div>
      ) : (
        <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Business Name</label>
              <input
                type="text"
                value={settings.businessName}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                placeholder="Your business name"
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Business Description</label>
              <textarea
                value={settings.businessDescription}
                onChange={(e) => setSettings({ ...settings, businessDescription: e.target.value })}
                placeholder="Describe your business..."
                rows={4}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Contact Email</label>
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                placeholder={user?.email || "your-email@example.com"}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
              <p className="text-xs text-gray-500 mt-1">This email will be shown to buyers for inquiries</p>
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
                    value={settings.bankName}
                    onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Account Holder Name</label>
                  <input
                    type="text"
                    placeholder="As shown on bank statement"
                    value={settings.accountHolderName}
                    onChange={(e) => setSettings({ ...settings, accountHolderName: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                  />
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2 text-gray-300">Account Number</label>
                <input
                  type="text"
                  placeholder="Enter full account number"
                  value={settings.accountNumber}
                  onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                />
              </div>
            </div>


            <button
              type="submit"
              disabled={loading}
              className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
