'use client'

// Helper for order age
function getTimeAgo(date: Date | string) {
  const now = new Date();
  const past = new Date(date);
  const diffInMs = now.getTime() - past.getTime();
  const diffInMins = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMins / 60);
  const diffInDays = Math.floor(diffInHours / 24);

  if (diffInDays > 0) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  if (diffInHours > 0) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  if (diffInMins > 0) return `${diffInMins} min${diffInMins > 1 ? 's' : ''} ago`;
  return 'just now';
}

// Force dynamic rendering - this should be in a server component (page.tsx) or ignored in 'use client'
// export const dynamic = 'force-dynamic'

import { useEffect, useState } from 'react'
import axios from 'axios'
import { useRouter } from 'next/navigation'

import Link from 'next/link'
import {
  Squares2X2Icon,
  UserGroupIcon,
  TagIcon,
  ShoppingBagIcon,
  CurrencyDollarIcon,
  InformationCircleIcon,
  Cog6ToothIcon,
  ChartBarIcon,
  UsersIcon,
  BuildingStorefrontIcon,
  CubeIcon,
  ClipboardDocumentListIcon,
  MagnifyingGlassIcon,
  BanknotesIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  EyeIcon,
  CheckIcon,
  ClipboardDocumentIcon,
  XMarkIcon,
  DevicePhoneMobileIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import { useAdminNotifications } from '@/src/hooks/useNotifications'
import { useCategoryStore } from '@/src/store/category'
import DisputeDetailModal from '@/src/components/DisputeDetailModal'
import { useConfirm } from '@/src/hooks/useConfirm'
import { AdminStatsSkeleton } from './AdminStatsSkeleton'
import AnnouncementBarSettings from './components/AnnouncementBarSettings'

export default function AdminPage() {
  const router = useRouter()
  const { user, isHydrated } = useAuthStore((state) => ({
    user: state.user,
    isHydrated: state.isHydrated,
  }))
  const { getAdminSymbol, convertPrice } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [activeTab, setActiveTab] = useState('stats')
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  // Notifications
  const { counts, markAsViewed } = useAdminNotifications()

  useEffect(() => {
    setMounted(true)
  }, [])

  // Handle badge marking
  useEffect(() => {
    if (activeTab === 'users' && counts.users > 0) {
      markAsViewed('users')
    }
    if (activeTab === 'orders' && counts.orders > 0) {
      markAsViewed('orders')
    }
  }, [activeTab, counts.users, counts.orders])

  const fetchStats = async (signal?: AbortSignal) => {
    const startTime = Date.now()
    try {
      const res = await api.get('/admin/stats', { signal })
      if (!signal?.aborted) {
        // Ensure minimum 300ms loading duration for smooth UX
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
    if (!mounted) return
    if (!isHydrated) return

    if (!user) {
      setLoading(false)
      router.push('/login')
      return
    }

    if (!user.isAdmin) {
      setLoading(false)
      router.push('/dashboard')
      return
    }

    const controller = new AbortController()
    setLoading(true)
    fetchStats(controller.signal)

    return () => controller.abort()
  }, [user, isHydrated, mounted, router])


  if (loading || !mounted) {
    return <AdminStatsSkeleton />
  }

  if ((!user || !user.isAdmin) && isHydrated) {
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
                fetchStats()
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

  if (!stats) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="container mx-auto px-4 sm:px-6 py-8 max-w-7xl text-center text-gray-400">
          No admin stats available yet.
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-6 sm:mb-8 bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
          Admin Panel
        </h1>

        <div className="flex gap-1 mb-6 sm:mb-8 glass rounded-xl p-1 border-purple-900/50 overflow-x-auto scrollbar-hide">
          <div className="flex gap-1 min-w-max">
            {[
              { id: 'stats', label: 'Stats', icon: ChartBarIcon },
              { id: 'users', label: 'Users', icon: UsersIcon, badge: counts.users },
              { id: 'seller-apps', label: 'Seller Apps', icon: ClipboardDocumentListIcon, badge: counts.sellerApps },
              { id: 'categories', label: 'Categories', icon: TagIcon },
              { id: 'orders', label: 'Orders', icon: ShoppingBagIcon, badge: counts.orders },
              { id: 'transactions', label: 'Transactions', icon: CurrencyDollarIcon },
              { id: 'withdrawals', label: 'Withdrawals', icon: BanknotesIcon, badge: counts.withdrawals },
              { id: 'disputes', label: 'Disputes', icon: InformationCircleIcon, badge: counts.disputes },
              { id: 'products', label: 'Products', icon: CubeIcon },
              { id: 'config', label: 'Config', icon: Cog6ToothIcon },
            ].map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg font-medium transition-all duration-200 flex items-center gap-2 whitespace-nowrap text-xs sm:text-sm ${activeTab === tab.id
                    ? 'bg-accent-cyan text-black'
                    : 'text-gray-400 hover:text-white hover:bg-card'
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

        {activeTab === 'stats' && stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
            <StatCard title="Total Users" value={stats.users.toString()} icon={UsersIcon} gradient="from-purple-600 to-purple-800" />
            <StatCard title="Sellers" value={stats.sellers.toString()} icon={BuildingStorefrontIcon} gradient="from-purple-500 to-pink-600" />
            <StatCard title="Products" value={stats.products.toString()} icon={CubeIcon} gradient="from-purple-600 to-indigo-600" />
            <StatCard title="Orders" value={stats.orders.toString()} icon={ShoppingBagIcon} gradient="from-purple-500 to-violet-600" />
            <StatCard title="Total Revenue" value={`${convertPrice(Number(stats.totalRevenue))}`} icon={CurrencyDollarIcon} gradient="from-green-500 to-emerald-600" />
          </div>
        )}

        {activeTab === 'users' && <UsersTab />}
        {activeTab === 'seller-apps' && <SellerApplicationsTab onUpdate={fetchStats} />}
        {activeTab === 'categories' && <CategoriesTab />}
        {activeTab === 'orders' && <OrdersTab />}
        {activeTab === 'transactions' && <TransactionsTab />}
        {activeTab === 'withdrawals' && <WithdrawalsTab onUpdate={fetchStats} />}
        {activeTab === 'disputes' && <DisputesTab />}
        {activeTab === 'products' && <ProductsTab />}
        {activeTab === 'config' && <ConfigTab />}
      </div>
    </div>
  )
}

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

export function UsersTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { user: currentUser } = useAuthStore()
  const { getAdminSymbol, convertPrice } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingUser, setEditingUser] = useState<string | null>(null)
  const [deletingUser, setDeletingUser] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    email: '',
    password: '',
    isAdmin: false,
  })
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    fetchUsers()
  }, [])

  const fetchUsers = async () => {
    try {
      const res = await api.get('/admin/users')
      setUsers(res.data)
    } catch (error) {
      console.error('Failed to fetch users:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleSeller = async (userId: string, currentValue: boolean) => {
    const result = await confirmAction({
      title: 'Toggle Seller Status',
      description: `Are you sure you want to ${currentValue ? 'remove' : 'grant'} seller privileges for this user?`,
      confirmText: currentValue ? 'Remove' : 'Grant',
      variant: currentValue ? 'warning' : 'success',
    })

    if (!result.confirmed) return

    try {
      await api.put(`/admin/users/${userId}`, { isSeller: !currentValue })
      fetchUsers()
      snackbar.success('User status updated')
    } catch (error) {
      snackbar.error('Could not update user status')
    }
  }

  const handleBanUser = async (userId: string) => {
    const userToBan = users.find(u => u.id === userId)
    if (!userToBan) return

    const isCurrentlyBanned = userToBan.isBanned

    if (isCurrentlyBanned) {
      // Unban - simple confirmation
      const result = await confirmAction({
        title: 'Unban User',
        description: 'Are you sure you want to unban this user? They will regain access to their account.',
        confirmText: 'Unban',
        variant: 'success',
      })

      if (!result.confirmed) return

      try {
        await api.put(`/admin/users/${userId}`, { isBanned: false, banReason: null })
        fetchUsers()
        snackbar.success('User unbanned')
      } catch (error) {
        snackbar.error('Failed to unban user')
      }
    } else {
      // Ban - requires reason input
      const result = await confirmAction({
        title: 'Ban User',
        description: 'This user will be blocked from accessing the platform.',
        confirmText: 'Ban User',
        variant: 'danger',
        requireInput: true,
        inputLabel: 'Ban Reason',
        inputPlaceholder: 'Enter reason for banning this user...',
      })

      if (!result.confirmed || !result.inputValue?.trim()) return

      try {
        await api.put(`/admin/users/${userId}`, { isBanned: true, banReason: result.inputValue })
        fetchUsers()
        snackbar.success('User banned')
      } catch (error) {
        snackbar.error('Failed to ban user')
      }
    }
  }

  const handleSaveEdit = async (userId: string) => {
    const userToEdit = users.find(u => u.id === userId)

    // Validate form
    if (!editForm.email && !editForm.password) {
      snackbar.warning('Please enter email or password to update')
      return
    }

    // Prevent admins from removing their own admin status
    if (currentUser && userId === currentUser.id && userToEdit?.isAdmin && !editForm.isAdmin) {
      snackbar.error('You cannot remove your own admin status')
      return
    }

    const result = await confirmAction({
      title: 'Update User',
      description: 'Are you sure you want to save these changes to the user\'s account?',
      confirmText: 'Save Changes',
    })

    if (!result.confirmed) return

    try {
      const updateData: any = {}
      if (editForm.email) updateData.email = editForm.email
      if (editForm.password) updateData.password = editForm.password

      // Only update isAdmin if not editing yourself, or if you're keeping yourself as admin
      if (!(currentUser && userId === currentUser.id)) {
        updateData.isAdmin = editForm.isAdmin
      } else if (editForm.isAdmin) {
        updateData.isAdmin = editForm.isAdmin
      }

      await api.put(`/admin/users/${userId}`, updateData)
      setEditingUser(null)
      setEditForm({ email: '', password: '', isAdmin: false })
      fetchUsers()
      snackbar.success('User updated successfully')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update user')
    }
  }

  const handleDeleteUser = async (userId: string) => {
    const userToDelete = users.find((u) => u.id === userId)
    if (!userToDelete) return

    const result = await confirmAction({
      title: 'Delete User',
      description: `Permanently delete ${userToDelete.firstName} ${userToDelete.lastName}? This action cannot be undone.`,
      confirmText: 'Delete User',
      cancelText: 'Cancel',
      variant: 'danger',
    })

    if (!result.confirmed) return

    setDeletingUser(userId)
    try {
      await api.delete(`/admin/users/${userId}`)
      setUsers((prev) => prev.filter((u) => u.id !== userId))
      snackbar.success('User deleted successfully')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete user')
    } finally {
      setDeletingUser(null)
    }
  }

  // Filter users based on search query
  const filteredUsers = users.filter((user) => {
    if (!searchQuery.trim()) return true
    const query = searchQuery.toLowerCase()
    const fullName = `${user.firstName} ${user.lastName}`.toLowerCase()
    const email = user.email.toLowerCase()
    const phone = (user.phoneNumber || '').toLowerCase()
    return fullName.includes(query) || email.includes(query) || phone.includes(query)
  })

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Users</h2>
        <div className="w-full sm:w-auto sm:max-w-md">
          <div className="relative">
            <input
              type="text"
              placeholder="Search by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 pl-10 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 text-sm"
            />
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          </div>
        </div>
      </div>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-10 w-full bg-white/5 rounded-lg border border-card-border"></div>
          <div className="glass rounded-2xl border border-card-border overflow-hidden">
            <div className="h-12 bg-white/5 border-b border-card-border"></div>
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-16 border-b border-card-border/50 flex items-center px-6 gap-4">
                <div className="h-10 w-10 rounded-full bg-white/5"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 bg-white/10 rounded"></div>
                  <div className="h-3 w-48 bg-white/5 rounded"></div>
                </div>
                <div className="h-8 w-24 bg-white/5 rounded-lg"></div>
              </div>
            ))}
          </div>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-12 text-gray-400">
          {searchQuery ? `No users found matching "${searchQuery}"` : 'No users found'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredUsers.map((user) => (
            <div key={user.id} className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                <div className="flex-1 w-full">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                    <p className="font-semibold text-base sm:text-lg">{user.firstName} {user.lastName}</p>
                    {user.isBanned && (
                      <span className="px-2 py-1 text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30 rounded">
                        Banned
                      </span>
                    )}
                    {user.isAdmin && (
                      <span className="px-2 py-1 text-xs font-medium bg-purple-500/20 text-purple-400 border border-purple-500/30 rounded">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-400">{user.email}</p>
                  <div className="mt-1 flex items-center gap-2 text-sm text-gray-500">
                    <DevicePhoneMobileIcon className="h-4 w-4 text-gray-600" />
                    <span className="font-mono">{user.phoneNumber || 'No phone number'}</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-1">
                    Balance: {convertPrice(Number(user.wallet?.balance || 0))}
                  </p>
                  {user.isBanned && user.banReason && (
                    <p className="text-sm text-red-400 mt-2">
                      Ban Reason: {user.banReason}
                    </p>
                  )}
                </div>
                <div className="flex gap-2 items-center flex-shrink-0">
                  {user.isAdmin ? (
                    <span className="px-3 sm:px-4 py-2 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30 text-xs sm:text-sm">
                      Admin
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleSeller(user.id, user.isSeller)}
                      className={`px-3 sm:px-4 py-2 rounded-lg transition-all text-xs sm:text-sm whitespace-nowrap ${user.isSeller ? 'bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30' : 'bg-white/5 hover:bg-white/10 border border-card-border'
                        }`}
                    >
                      {user.isSeller ? 'Seller' : 'Make Seller'}
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons - Allow admins to edit themselves, but not other admins */}
              {(!user.isAdmin || (user.isAdmin && currentUser && user.id === currentUser.id)) && (
                <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-purple-900/50">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUser(editingUser === user.id ? null : user.id)
                      setEditForm({ email: user.email, password: '', isAdmin: user.isAdmin || false })
                    }}
                    className="px-3 sm:px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 rounded-lg text-xs sm:text-sm font-medium transition-all"
                  >
                    {editingUser === user.id ? 'Cancel Edit' : 'Edit'}
                  </button>
                  {/* Don't allow admins to ban themselves */}
                  {!(user.isAdmin && currentUser && user.id === currentUser.id) && (
                    <button
                      type="button"
                      onClick={() => handleBanUser(user.id)}
                      className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${user.isBanned
                        ? 'bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30'
                        : 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30'
                        }`}
                    >
                      {user.isBanned ? 'Unban' : 'Ban'}
                    </button>
                  )}
                  {!user.isAdmin && !(currentUser && user.id === currentUser.id) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(user.id)}
                      disabled={deletingUser === user.id}
                      className="px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 disabled:opacity-60 inline-flex items-center gap-1"
                    >
                      <TrashIcon className="h-4 w-4" />
                      {deletingUser === user.id ? 'Deleting...' : 'Delete'}
                    </button>
                  )}
                </div>
              )}

              {/* Edit Form */}
              {editingUser === user.id && (
                <div className="mt-4 p-4 bg-white/5 rounded-lg border border-card-border">
                  <h4 className="font-semibold mb-3">Edit User</h4>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium mb-1 text-gray-300">Email</label>
                      <input
                        type="email"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="w-full px-3 py-2 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1 text-gray-300">New Password (leave empty to keep current)</label>
                      <input
                        type="password"
                        value={editForm.password}
                        onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                        placeholder="Enter new password"
                        className="w-full px-3 py-2 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white text-sm"
                      />
                    </div>
                    {/* Only show admin checkbox if not editing yourself (admins can't remove their own admin status) */}
                    {!(user.isAdmin && currentUser && user.id === currentUser.id) && (
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`admin-${user.id}`}
                          checked={editForm.isAdmin}
                          onChange={(e) => setEditForm({ ...editForm, isAdmin: e.target.checked })}
                          className="h-4 w-4 text-purple-600 bg-white/5 border-purple-900/50 rounded focus:ring-purple-500"
                        />
                        <label htmlFor={`admin-${user.id}`} className="text-sm text-gray-300">
                          Make Admin
                        </label>
                      </div>
                    )}
                    {user.isAdmin && currentUser && user.id === currentUser.id && (
                      <div className="text-xs text-gray-500 italic">
                        You cannot remove your own admin status
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(user.id)}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg text-sm font-medium transition-all"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function CategoriesTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { categories, fetchCategories, loading } = useCategoryStore()
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({ name: '', slug: '', description: '' })

  useEffect(() => {
    fetchCategories()
  }, [fetchCategories])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/categories', formData)
      setShowForm(false)
      setFormData({ name: '', slug: '', description: '' })
      fetchCategories(true)
      snackbar.success('Category created')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to create category')
    }
  }

  const handleDelete = async (categoryId: string) => {
    const result = await confirmAction({
      title: 'Delete Category',
      description: 'Are you sure you want to delete this category? This action cannot be undone.',
      variant: 'danger',
      confirmText: 'Delete',
    })

    if (!result.confirmed) return

    try {
      await api.delete(`/categories/${categoryId}`)
      fetchCategories(true)
      snackbar.success('Category deleted')
    } catch (error) {
      snackbar.error('Failed to delete category')
    }
  }

  return (
    <div className="animate-slide-up">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Categories</h2>
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all"
        >
          Create Category
        </button>
      </div>

      {showForm && (
        <div className="glass rounded-2xl p-6 mb-6 border border-card-border">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Slug</label>
              <input
                type="text"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                required
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div className="flex gap-4">
              <button type="submit" className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all">
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg font-medium transition-all"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-24 glass rounded-xl border border-card-border"></div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {categories.map((cat) => (
            <div key={cat.id} className="glass rounded-2xl p-6 flex justify-between items-center border border-card-border">
              <div>
                <p className="font-semibold text-lg">{cat.name}</p>
                <p className="text-sm text-gray-400">{cat.slug}</p>
                {cat.description && (
                  <p className="text-sm text-gray-500 mt-2">{cat.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleDelete(cat.id)}
                className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors border border-red-500/30"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function OrdersTab() {
  const snackbar = useSnackbar()
  const { convertPrice } = useCurrencyStore()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [gatewayFilter, setGatewayFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [viewAll, setViewAll] = useState(false)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [rechecking, setRechecking] = useState<string | null>(null)
  const [recheckResult, setRecheckResult] = useState<any>(null)
  const pageSize = 10

  useEffect(() => {
    fetchOrders()
  }, [currentPage, statusFilter, gatewayFilter, viewAll])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setCurrentPage(1)
      fetchOrders(1)
    }, 300)

    return () => clearTimeout(timeout)
  }, [searchQuery])

  const fetchOrders = async (pageOverride?: number) => {
    try {
      setLoading(true)
      const pageToLoad = pageOverride || currentPage
      const res = await api.get('/admin/orders', {
        params: {
          page: pageToLoad,
          limit: pageSize,
          viewAll,
          q: searchQuery || undefined,
          status: statusFilter,
          gateway: gatewayFilter,
        }
      })
      setOrders(res.data.orders || [])
      setTotalPages(res.data.pagination?.totalPages || 1)
      setTotalCount(res.data.pagination?.totalCount || 0)
    } catch (error) {
      console.error('Failed to fetch orders:', error)
      snackbar.error('Failed to fetch orders')
    } finally {
      setLoading(false)
    }
  }

  // Recheck payment status (read only)
  const handleRecheckPayment = async (orderId: string) => {
    setRechecking(orderId)
    setRecheckResult(null)
    try {
      const res = await api.get(`/admin/orders/${orderId}/recheck-payment`)
      setRecheckResult(res.data)
      snackbar.success('Gateway status fetched')
    } catch (err: any) {
      snackbar.error(err.response?.data?.error || 'Recheck failed')
    } finally {
      setRechecking(null)
    }
  }

  // Get unique statuses and gateways for filter
  const statuses = ['all', 'pending', 'processing', 'pending_delivery', 'completed', 'cancelled', 'refunded', 'cancelled_refunded']
  const gateways = ['all', 'wallet', 'stripe', 'toyyibpay', 'senangpay']

  // Calculate stats
  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
  const totalFees = orders.reduce((sum, o) => sum + Number(o.platformFee || 0), 0)

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return
    setCurrentPage(page)
  }

  const toggleViewAll = () => {
    setViewAll((prev) => !prev)
    setCurrentPage(1)
  }

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">All Orders</h2>

        {/* Stats Summary */}
        <div className="flex gap-4 text-sm">
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Orders:</span>{' '}
            <span className="font-bold text-white">{totalCount}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">{viewAll ? 'All Revenue:' : 'Page Revenue:'}</span>{' '}
            <span className="font-bold text-green-400">{convertPrice(totalRevenue)}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Fees:</span>{' '}
            <span className="font-bold text-accent-cyan">{convertPrice(totalFees)}</span>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Search by Order ID, buyer name/email, seller name/email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-3 pl-10 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
          />
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setCurrentPage(1)
          }}
          className="px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
        >
          {statuses.map((status) => (
            <option key={status} value={status} className="bg-gray-900">
              {status === 'all' ? 'All Statuses' : status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>
        <select
          value={gatewayFilter}
          onChange={(e) => {
            setGatewayFilter(e.target.value)
            setCurrentPage(1)
          }}
          className="px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
        >
          {gateways.map((gw) => (
            <option key={gw} value={gw} className="bg-gray-900">
              {gw === 'all' ? 'All Gateways' : gw.charAt(0).toUpperCase() + gw.slice(1)}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={toggleViewAll}
          className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg text-sm font-medium transition-colors"
        >
          {viewAll ? 'Paginated (10/page)' : 'View All'}
        </button>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="h-32 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <p className="text-gray-400">
            {searchQuery || statusFilter !== 'all' ? 'No orders match your search' : 'No orders yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="glass rounded-2xl border border-card-border overflow-hidden">
              {/* Order Header - Clickable */}
              <div
                className="p-4 sm:p-6 cursor-pointer hover:bg-white/5 transition-colors"
                onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
              >
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <p className="font-semibold text-lg font-mono">#{order.id}</p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigator.clipboard.writeText(order.id)
                          snackbar.copied('Order ID')
                        }}
                        className="text-xs px-2 py-1 bg-white/10 hover:bg-white/20 rounded transition-colors"
                      >
                        Copy
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-gray-500">Buyer:</span>{' '}
                        <span className="text-white">{order.buyer.firstName} {order.buyer.lastName}</span>
                        <span className="text-gray-500 ml-1">({order.buyer.email})</span>
                      </div>
                      <div>
                        <span className="text-gray-500">Seller:</span>{' '}
                        <span className="text-white">{order.seller.firstName} {order.seller.lastName}</span>
                        <span className="text-gray-500 ml-1">({order.seller.email})</span>
                      </div>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      {new Date(order.createdAt).toLocaleString()} ({getTimeAgo(order.createdAt)}) ΓÇó {order.paymentMethod || 'wallet'}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xl font-bold text-white">{convertPrice(Number(order.totalAmount))}</p>
                    <p className="text-sm text-gray-400">
                      Fee: <span className="text-accent-cyan">{convertPrice(Number(order.platformFee || 0))}</span>
                    </p>
                    <span className={`inline-block mt-2 px-3 py-1 rounded-lg text-xs font-medium ${order.status === 'completed' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                      (order.status === 'pending' && order.paymentMethod !== 'wallet') ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                        order.status === 'pending_delivery' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                          order.status === 'refunded' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                            'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                      }`}>
                      {order.status === 'pending' && order.paymentMethod !== 'wallet' ? 'unpaid' : order.status}
                    </span>
                  </div>
                </div>

                {/* Expand indicator */}
                <div className="flex justify-center mt-3">
                  <svg
                    className={`w-5 h-5 text-gray-500 transition-transform ${expandedOrder === order.id ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {/* Expanded Order Details */}
              {expandedOrder === order.id && (
                <div className="border-t border-card-border p-4 sm:p-6 bg-white/5">
                  <h4 className="font-semibold mb-4 text-gray-300">Order Items</h4>
                  <div className="space-y-3">
                    {order.items?.map((item: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center p-3 bg-black/20 rounded-lg">
                        <div className="flex items-center gap-3">
                          {item.product?.imageUrl && (
                            <img
                              src={item.product.imageUrl}
                              alt={item.product?.title}
                              className="w-12 h-12 object-cover rounded-lg"
                            />
                          )}
                          <div>
                            <p className="font-medium">{item.product?.title || 'Unknown Product'}</p>
                            <p className="text-sm text-gray-400">
                              Qty: {item.quantity} ├ù {convertPrice(Number(item.price))}
                            </p>
                          </div>
                        </div>
                        <p className="font-bold">{convertPrice(Number(item.price) * item.quantity)}</p>
                      </div>
                    ))}
                  </div>

                  {/* Order Summary */}
                  <div className="mt-4 pt-4 border-t border-card-border grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">Total Amount</p>
                      <p className="font-bold text-lg">{convertPrice(Number(order.totalAmount))}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Platform Fee</p>
                      <p className="font-bold text-lg text-accent-cyan">{convertPrice(Number(order.platformFee || 0))}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Seller Received</p>
                      <p className="font-bold text-lg text-green-400">{convertPrice(Number(order.sellerAmount || 0))}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Payment Method</p>
                      <p className="font-bold text-lg capitalize">{order.paymentMethod || 'wallet'}</p>
                    </div>
                  </div>

                  {order.stripePaymentId && (
                    <div className="mt-4 p-3 bg-purple-500/10 rounded-lg border border-purple-500/30">
                      <p className="text-xs text-gray-400">Stripe Payment ID</p>
                      <p className="font-mono text-sm text-purple-300 break-all">{order.stripePaymentId}</p>
                    </div>
                  )}

                  {/* Audit Actions (Recheck Payment) */}
                  {order.paymentMethod !== 'wallet' && (
                    <div className="mt-6 pt-6 border-t border-card-border">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div>
                          <h5 className="text-sm font-semibold text-gray-300 mb-1">Payment Audit</h5>
                          <p className="text-xs text-gray-500">Query the gateway directly to verify current status.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRecheckPayment(order.id)}
                          disabled={rechecking === order.id}
                          className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg text-xs font-medium transition-all flex items-center gap-2"
                        >
                          {rechecking === order.id ? (
                            <div className="w-3 h-3 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                          ) : (
                            <ClockIcon className="w-3.5 h-3.5" />
                          )}
                          {rechecking === order.id ? 'Checking...' : 'Recheck Payment Status'}
                        </button>
                      </div>

                      {recheckResult && rechecking === null && (
                        <div className="mt-4 p-4 bg-black/20 border border-card-border rounded-xl animate-slide-up">
                          <div className="flex items-center gap-2 mb-3">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Gateway Response:</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${recheckResult.status === 'succeeded' || recheckResult.status === 'captured' || recheckResult.status === '00'
                              ? 'bg-green-500/20 text-green-400'
                              : 'bg-yellow-500/20 text-yellow-400'
                              }`}>
                              {recheckResult.status}
                            </span>
                          </div>
                          <pre className="text-[10px] font-mono text-gray-400 overflow-x-auto p-3 bg-black/40 rounded-lg max-h-40 custom-scrollbar">
                            {JSON.stringify(recheckResult.raw, null, 2)}
                          </pre>
                          <p className="mt-3 text-[10px] text-gray-500 italic">
                            [!NOTE] This is a read-only check. To finalize this order, the system requires an official callback or webhook from the gateway.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {!viewAll && totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => handlePageChange(pageNum)}
                  className={`min-w-[36px] px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                    currentPage === pageNum
                      ? 'bg-purple-500/25 border-purple-400/60 text-white'
                      : 'bg-white/5 border-card-border text-gray-300 hover:bg-white/10'
                  }`}
                >
                  {pageNum}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function TransactionsTab() {
  const { getAdminSymbol, convertPrice } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [transactions, setTransactions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  useEffect(() => {
    fetchTransactions()
  }, [])

  const fetchTransactions = async () => {
    try {
      const res = await api.get('/admin/transactions')
      setTransactions(res.data)
    } catch (error) {
      console.error('Failed to fetch transactions:', error)
    } finally {
      setLoading(false)
    }
  }

  // Get unique transaction types
  const types = ['all', ...Array.from(new Set(transactions.map(t => t.type)))]

  // Filter transactions
  const filteredTransactions = transactions.filter((tx) => {
    const matchesType = typeFilter === 'all' || tx.type === typeFilter

    if (!searchQuery.trim()) return matchesType

    const query = searchQuery.toLowerCase()
    const userName = `${tx.user.firstName} ${tx.user.lastName}`.toLowerCase()
    const userEmail = tx.user.email?.toLowerCase() || ''
    const description = tx.description?.toLowerCase() || ''
    const txId = tx.id?.toLowerCase() || ''

    const matchesSearch = userName.includes(query) ||
      userEmail.includes(query) ||
      description.includes(query) ||
      txId.includes(query)

    return matchesType && matchesSearch
  })

  // Calculate totals
  const totalPositive = filteredTransactions.filter(t => Number(t.amount) > 0).reduce((sum, t) => sum + Number(t.amount), 0)
  const totalNegative = filteredTransactions.filter(t => Number(t.amount) < 0).reduce((sum, t) => sum + Number(t.amount), 0)

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Transactions</h2>

        {/* Stats */}
        <div className="flex gap-4 text-sm">
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Count:</span>{' '}
            <span className="font-bold text-white">{filteredTransactions.length}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">In:</span>{' '}
            <span className="font-bold text-green-400">+{convertPrice(totalPositive)}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Out:</span>{' '}
            <span className="font-bold text-red-400">{convertPrice(totalNegative)}</span>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Search by user name, email, description, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-3 pl-10 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
          />
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
        >
          {types.map((type) => (
            <option key={type} value={type} className="bg-gray-900">
              {type === 'all' ? 'All Types' : type.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase())}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="h-24 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <p className="text-gray-400">
            {searchQuery || typeFilter !== 'all' ? 'No transactions match your search' : 'No transactions yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTransactions.map((tx) => (
            <div key={tx.id} className={`glass rounded-xl p-4 border ${Number(tx.amount) >= 0 ? 'border-green-500/20' : 'border-red-500/20'
              }`}>
              <div className="flex flex-col sm:flex-row justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-semibold">{tx.user.firstName} {tx.user.lastName}</p>
                    <span className="text-xs text-gray-500">({tx.user.email})</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs px-2 py-1 rounded ${tx.type === 'deposit' ? 'bg-green-500/20 text-green-400' :
                      tx.type === 'withdrawal' ? 'bg-red-500/20 text-red-400' :
                        tx.type === 'sale' ? 'bg-purple-500/20 text-purple-400' :
                          tx.type === 'purchase' ? 'bg-blue-500/20 text-blue-400' :
                            tx.type === 'referral_bonus' ? 'bg-yellow-500/20 text-yellow-400' :
                              tx.type === 'withdrawal_refund' ? 'bg-orange-500/20 text-orange-400' :
                                'bg-gray-500/20 text-gray-400'
                      }`}>
                      {tx.type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-sm text-gray-400">{tx.description}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    {new Date(tx.createdAt).toLocaleString()}
                    {tx.order && (
                      <span className="ml-2">
                        ΓÇó Order: <code className="text-gray-400">#{tx.order.id?.slice(0, 8)}</code>
                      </span>
                    )}
                  </p>
                </div>
                <p className={`font-bold text-xl flex-shrink-0 ${Number(tx.amount) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                  {Number(tx.amount) >= 0 ? '+' : ''}{convertPrice(Number(tx.amount))}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function WithdrawalsTab({ onUpdate }: { onUpdate: () => void }) {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { getAdminSymbol, convertPrice } = useCurrencyStore()
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null)

  useEffect(() => {
    fetchWithdrawals()
  }, [])

  const fetchWithdrawals = async () => {
    try {
      const res = await api.get('/admin/withdrawals')
      setWithdrawals(res.data)
    } catch (error) {
      console.error('Failed to fetch withdrawals:', error)
    } finally {
      setLoading(false)
    }
  }

  const maskAccountNumber = (num: string) => {
    if (!num) return 'N/A'
    if (num.length <= 4) return num
    return `**** ${num.slice(-4)}`
  }

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30'
      case 'processing': return 'bg-blue-500/20 text-blue-500 border-blue-500/30'
      case 'completed': return 'bg-green-500/20 text-green-500 border-green-500/30'
      case 'rejected': return 'bg-red-500/20 text-red-500 border-red-500/30'
      default: return 'bg-gray-500/20 text-gray-500 border-gray-500/30'
    }
  }

  return (
    <div className="animate-slide-up">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Withdrawals</h2>
        <div className="flex gap-4 text-sm">
          <div className="glass px-4 py-2 rounded-lg border border-yellow-500/30">
            <span className="text-gray-400">Pending:</span>{' '}
            <span className="font-bold text-yellow-400">{withdrawals.filter(w => w.status === 'pending').length}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-blue-500/30">
            <span className="text-gray-400">Processing:</span>{' '}
            <span className="font-bold text-blue-400">{withdrawals.filter(w => w.status === 'processing').length}</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="h-16 glass rounded-xl border border-card-border"></div>
          ))}
        </div>
      ) : withdrawals.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center border border-card-border">
          <BanknotesIcon className="w-12 h-12 mx-auto text-gray-500 mb-4" />
          <p className="text-gray-400">No withdrawal requests found</p>
        </div>
      ) : (
        <div className="glass rounded-2xl border border-card-border overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-card-border bg-white/5">
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">User</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">Bank Details</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">Amount</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">Date</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400">Status</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-gray-400 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border/50">
                {withdrawals.map((withdrawal) => {
                  const bankInfo = withdrawal.bankSnapshot ? JSON.parse(withdrawal.bankSnapshot) : {}
                  return (
                    <tr key={withdrawal.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="px-6 py-4">
                        <div className="font-medium text-white">{withdrawal.user.firstName} {withdrawal.user.lastName}</div>
                        <div className="text-xs text-gray-500">{withdrawal.user.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-300">{bankInfo.bankName || 'Unknown'}</div>
                        <div className="text-xs text-gray-500 font-mono tracking-wider">{maskAccountNumber(bankInfo.accountNumber)}</div>
                      </td>
                      <td className="px-6 py-4 font-bold text-accent-cyan">
                        {convertPrice(Number(withdrawal.amount))}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(withdrawal.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-xs uppercase font-bold tracking-widest">
                        <span className={`px-2 py-1 rounded border ${getStatusStyle(withdrawal.status)}`}>
                          {withdrawal.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setSelectedWithdrawal(withdrawal)}
                          className="p-2 hover:bg-purple-500/20 text-purple-400 rounded-lg transition-colors group-hover:scale-110"
                          title="View Details"
                        >
                          <EyeIcon className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedWithdrawal && (
        <WithdrawalDetailModal
          withdrawal={selectedWithdrawal}
          onClose={() => {
            setSelectedWithdrawal(null)
            fetchWithdrawals()
            onUpdate()
          }}
        />
      )}
    </div>
  )
}

function WithdrawalDetailModal({ withdrawal, onClose }: { withdrawal: any, onClose: () => void }) {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { convertPrice } = useCurrencyStore()
  const [isProcessing, setIsProcessing] = useState(false)
  const bankInfo = withdrawal.bankSnapshot ? JSON.parse(withdrawal.bankSnapshot) : {}

  const handleApprove = async () => {
    const result = await confirmAction({
      title: 'Move to Processing',
      description: 'This withdrawal will be marked as processing. You can then copy details and perform the transfer.',
      confirmText: 'Move to Processing',
      variant: 'info'
    })
    if (!result.confirmed) return

    setIsProcessing(true)
    try {
      await api.post(`/admin/withdrawals/${withdrawal.id}/approve`)
      snackbar.success('Withdrawal moved to processing')
      onClose()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update withdrawal')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleComplete = async () => {
    const result = await confirmAction({
      title: 'Mark as Completed',
      description: 'Have you manually transferred the funds to the user? This will finalize the request.',
      confirmText: 'Mark as Completed',
      variant: 'success'
    })
    if (!result.confirmed) return

    setIsProcessing(true)
    try {
      await api.post(`/admin/withdrawals/${withdrawal.id}/complete`)
      snackbar.success('Withdrawal marked as completed')
      onClose()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to complete withdrawal')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleReject = async () => {
    const result = await confirmAction({
      title: 'Reject Withdrawal',
      description: 'Funds will be returned to the user\'s wallet.',
      variant: 'danger',
      confirmText: 'Reject Request',
      requireInput: true,
      inputLabel: 'Rejection Reason',
      inputPlaceholder: 'Enter reason for rejection...'
    })
    if (!result.confirmed || !result.inputValue?.trim()) return

    setIsProcessing(true)
    try {
      await api.post(`/admin/withdrawals/${withdrawal.id}/reject`, { reason: result.inputValue })
      snackbar.success('Withdrawal rejected')
      onClose()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to reject withdrawal')
    } finally {
      setIsProcessing(false)
    }
  }

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    snackbar.success(`${label} copied!`)
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="glass rounded-3xl w-full max-w-lg border border-card-border overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-6 border-b border-card-border flex justify-between items-center bg-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
              <BanknotesIcon className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Withdrawal Details</h3>
              <p className="text-xs text-gray-500 font-mono tracking-tighter uppercase">{withdrawal.id}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
          {/* User & Amount */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white/5 border border-card-border">
              <p className="text-xs text-gray-500 font-bold uppercase mb-1">Requested By</p>
              <p className="font-semibold text-white">{withdrawal.user.firstName} {withdrawal.user.lastName}</p>
              <p className="text-xs text-gray-400 truncate">{withdrawal.user.email}</p>
            </div>
            <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30">
              <p className="text-xs text-purple-400 font-bold uppercase mb-1">Amount</p>
              <p className="text-xl font-bold text-white">{convertPrice(Number(withdrawal.amount))}</p>
              <p className="text-xs text-purple-500 italic mt-0.5">User Balance: {convertPrice(Number(withdrawal.user.wallet?.balance || 0))}</p>
            </div>
          </div>

          {/* Bank Details */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
              Bank Account Information
              <span className="flex-1 h-px bg-card-border"></span>
            </h4>

            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-white/5 border border-card-border hover:border-purple-500/30 transition-colors group relative">
                <p className="text-xs text-gray-500 mb-1">Account Holder Name</p>
                <div className="flex justify-between items-center">
                  <p className="font-medium text-lg text-white uppercase tracking-wide">{bankInfo.accountHolderName || 'N/A'}</p>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(bankInfo.accountHolderName, 'Holder name')}
                    className="p-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-purple-500/20 text-purple-400 rounded hover:bg-purple-500/30"
                  >
                    <ClipboardDocumentIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-card-border hover:border-purple-500/30 transition-colors group relative">
                <p className="text-xs text-gray-500 mb-1">Account Number</p>
                <div className="flex justify-between items-center">
                  <p className="font-mono text-xl text-white tracking-[0.2em]">{bankInfo.accountNumber || 'N/A'}</p>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(bankInfo.accountNumber, 'Account number')}
                    className="p-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-purple-500/20 text-purple-400 rounded hover:bg-purple-500/30"
                  >
                    <ClipboardDocumentIcon className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-card-border">
                <p className="text-xs text-gray-500 mb-1">Bank Name</p>
                <p className="font-medium text-gray-300">{bankInfo.bankName || 'N/A'}</p>
              </div>
            </div>
          </div>

          {/* Status History */}
          <div className="p-4 rounded-2xl bg-black/20 border border-card-border">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs text-gray-500 uppercase font-bold">Current Status</span>
              <span className={`text-[10px] px-2 py-0.5 rounded-full border uppercase font-bold tracking-tighter ${withdrawal.status === 'pending' ? 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30' :
                withdrawal.status === 'processing' ? 'bg-blue-500/20 text-blue-500 border-blue-500/30' :
                  withdrawal.status === 'completed' ? 'bg-green-500/20 text-green-500 border-green-500/30' :
                    'bg-red-500/20 text-red-500 border-red-500/30'
                }`}>
                {withdrawal.status}
              </span>
            </div>
            {withdrawal.reason && (
              <p className="text-sm text-red-400 p-2 bg-red-500/5 rounded border border-red-500/10 italic">
                Reason: {withdrawal.reason}
              </p>
            )}
            <p className="text-[10px] text-gray-600 mt-2">Requested on {new Date(withdrawal.createdAt).toLocaleString()}</p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-card-border bg-white/5 flex gap-3">
          {withdrawal.status === 'pending' && (
            <>
              <button
                disabled={isProcessing}
                onClick={handleApprove}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-blue-800 hover:from-blue-700 hover:to-blue-900 text-white rounded-xl font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ClockIcon className="w-5 h-5" />
                Approve (Processing)
              </button>
              <button
                disabled={isProcessing}
                onClick={handleReject}
                className="px-6 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl font-bold transition-all disabled:opacity-50"
              >
                Reject
              </button>
            </>
          )}

          {withdrawal.status === 'processing' && (
            <div className="flex-1 flex gap-3">
              <button
                disabled={isProcessing}
                onClick={handleComplete}
                className="flex-1 py-3 bg-gradient-to-r from-green-600 to-green-800 hover:from-green-700 hover:to-green-900 text-white rounded-xl font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <CheckIcon className="w-6 h-6" />
                Mark as Completed
              </button>
              <button
                disabled={isProcessing}
                onClick={handleReject}
                className="px-6 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl font-bold transition-all disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          )}

          {withdrawal.status !== 'pending' && withdrawal.status !== 'processing' && (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 border border-card-border rounded-xl font-bold transition-all"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function DisputesTab() {
  const snackbar = useSnackbar()
  const [disputes, setDisputes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null)
  const [resolving, setResolving] = useState<string | null>(null)
  const [resolutionTexts, setResolutionTexts] = useState<{ [key: string]: string }>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    fetchDisputes()
  }, [showAll])

  const fetchDisputes = async () => {
    try {
      const res = await api.get(showAll ? '/admin/disputes?all=true' : '/admin/disputes')
      setDisputes(res.data)
    } catch (error) {
      console.error('Failed to fetch disputes:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleResolve = async (id: string) => {
    const resolution = resolutionTexts[id]
    if (!resolution?.trim()) {
      snackbar.warning('Please enter a resolution')
      return
    }
    setResolving(id)
    try {
      await api.post(`/admin/disputes/${id}/resolve`, {
        resolution,
        status: 'resolved',
      })
      setResolutionTexts({ ...resolutionTexts, [id]: '' })
      setResolving(null)
      fetchDisputes()
      snackbar.success('Dispute resolved')
    } catch (error) {
      snackbar.error('Failed to resolve dispute')
    } finally {
      setResolving(null)
    }
  }

  // Filter disputes
  const filteredDisputes = disputes.filter((dispute) => {
    const matchesStatus = statusFilter === 'all' || dispute.status === statusFilter

    if (!searchQuery.trim()) return matchesStatus

    const query = searchQuery.toLowerCase()
    const orderId = dispute.orderId?.toLowerCase() || ''
    const buyerName = `${dispute.buyer.firstName} ${dispute.buyer.lastName}`.toLowerCase()
    const buyerEmail = dispute.buyer.email?.toLowerCase() || ''
    const sellerName = `${dispute.seller.firstName} ${dispute.seller.lastName}`.toLowerCase()
    const sellerEmail = dispute.seller.email?.toLowerCase() || ''
    const reason = dispute.reason?.toLowerCase() || ''

    const matchesSearch = orderId.includes(query) ||
      buyerName.includes(query) ||
      buyerEmail.includes(query) ||
      sellerName.includes(query) ||
      sellerEmail.includes(query) ||
      reason.includes(query)

    return matchesStatus && matchesSearch
  })

  // Stats
  const openCount = disputes.filter(d => d.status === 'escalated').length
  const resolvedCount = disputes.filter(d =>
    d.status === 'resolved_by_admin' || d.status === 'resolved_by_seller'
  ).length

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Disputes</h2>

        {/* Stats */}
        <div className="flex gap-4 text-sm">
          <div className="glass px-4 py-2 rounded-lg border border-yellow-500/30">
            <span className="text-gray-400">Escalated:</span>{' '}
            <span className="font-bold text-yellow-400">{openCount}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-green-500/30">
            <span className="text-gray-400">Resolved:</span>{' '}
            <span className="font-bold text-green-400">{resolvedCount}</span>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Search by Order ID, buyer/seller name, email, or reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-4 py-3 pl-10 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
          />
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
        >
          <option value="all" className="bg-gray-900">All Statuses</option>
          <option value="escalated" className="bg-gray-900">Escalated</option>
          <option value="resolved_by_admin" className="bg-gray-900">Resolved by Admin</option>
          <option value="resolved_by_seller" className="bg-gray-900">Resolved by Seller</option>
        </select>
        <button
          onClick={() => setShowAll(!showAll)}
          className="px-4 py-3 bg-white/5 border border-card-border rounded-lg hover:bg-white/10 transition-colors text-white"
        >
          {showAll ? 'Show Escalated Only' : 'View All'}
        </button>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : filteredDisputes.length === 0 ? (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <p className="text-gray-400">
            {searchQuery || statusFilter !== 'all' ? 'No disputes match your search' : 'No disputes yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDisputes.map((dispute) => (
            <div key={dispute.id} className={`glass rounded-2xl p-6 border ${dispute.status === 'escalated' ? 'border-yellow-500/30' : 'border-green-500/30'
              }`}>
              <div className="flex flex-col sm:flex-row justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <p className="font-semibold text-lg font-mono">Order #{dispute.orderId}</p>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(dispute.orderId)
                        snackbar.copied('Order ID')
                      }}
                      className="text-xs px-2 py-1 bg-white/10 hover:bg-white/20 rounded transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-gray-500">Buyer:</span>{' '}
                      <span className="text-white">{dispute.buyer.firstName} {dispute.buyer.lastName}</span>
                      <span className="text-gray-500 ml-1">({dispute.buyer.email})</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Seller:</span>{' '}
                      <span className="text-white">{dispute.seller.firstName} {dispute.seller.lastName}</span>
                      <span className="text-gray-500 ml-1">({dispute.seller.email})</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Submitted: {new Date(dispute.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className={`px-4 py-2 rounded-lg text-sm font-medium h-fit ${dispute.status === 'resolved_by_admin' || dispute.status === 'resolved_by_seller' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                  dispute.status === 'escalated' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                    'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                  }`}>
                  {dispute.status === 'escalated' ? 'ΓÜá Escalated' : 'Γ£ô Resolved'}
                </span>
              </div>

              {/* Dispute Reason */}
              <div className="p-4 bg-white/5 rounded-lg border border-card-border mb-4">
                <p className="text-xs font-semibold text-gray-400 mb-2">ISSUE REPORTED</p>
                <p className="text-gray-300">{dispute.reason}</p>
              </div>

              {/* Product Info */}
              {dispute.order?.items?.[0]?.product && (
                <div className="p-3 bg-purple-500/10 rounded-lg border border-purple-500/30 mb-4">
                  <p className="text-xs text-gray-400 mb-1">Product</p>
                  <p className="font-medium text-purple-300">{dispute.order.items[0].product.title}</p>
                </div>
              )}

              {/* View Details Button */}
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedDisputeId(dispute.id)}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
                >
                  View Details & Messages
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {selectedDisputeId && (
        <DisputeDetailModal
          disputeId={selectedDisputeId}
          onClose={() => {
            setSelectedDisputeId(null)
            fetchDisputes()
          }}
        />
      )}
    </div>
  )
}

export function SellerApplicationsTab({ onUpdate }: { onUpdate: () => void }) {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [applications, setApplications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')

  useEffect(() => {
    fetchApplications()
  }, [statusFilter])

  const fetchApplications = async () => {
    try {
      const params = statusFilter === 'all' ? {} : { status: statusFilter }
      const res = await api.get('/seller-applications/admin/list', { params })
      setApplications(res.data)
    } catch (error) {
      console.error('Failed to fetch applications:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (appId: string) => {
    const result = await confirmAction({
      title: 'Approve Seller Application',
      description: 'Are you sure you want to approve this seller application? The user will be granted seller permissions immediately.',
      confirmText: 'Approve',
      variant: 'success',
    })

    if (!result.confirmed) return

    try {
      await api.post(`/seller-applications/admin/${appId}/approve`)
      snackbar.success('Seller application approved')
      fetchApplications()
      onUpdate()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to approve application')
    }
  }

  const handleReject = async (appId: string) => {
    const result = await confirmAction({
      title: 'Reject Seller Application',
      description: 'Provide a reason to help the user understand what they need to improve.',
      variant: 'danger',
      confirmText: 'Reject',
      requireInput: true,
      inputLabel: 'Rejection Reason (Optional)',
      inputPlaceholder: 'Explain why this application is being rejected...',
    })

    if (!result.confirmed) return

    try {
      await api.post(`/seller-applications/admin/${appId}/reject`, {
        reason: result.inputValue || undefined,
      })
      snackbar.success('Seller application rejected')
      fetchApplications()
      onUpdate()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to reject application')
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="px-2 py-1 text-xs rounded-full bg-yellow-500/20 text-yellow-400 flex items-center gap-1"><ClockIcon className="w-3 h-3" /> Pending</span>
      case 'approved':
        return <span className="px-2 py-1 text-xs rounded-full bg-green-500/20 text-green-400 flex items-center gap-1"><CheckCircleIcon className="w-3 h-3" /> Approved</span>
      case 'rejected':
        return <span className="px-2 py-1 text-xs rounded-full bg-red-500/20 text-red-400 flex items-center gap-1"><XCircleIcon className="w-3 h-3" /> Rejected</span>
      default:
        return null
    }
  }

  return (
    <div className="animate-slide-up">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Seller Applications</h2>
        <div className="flex gap-2">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${statusFilter === f
                ? 'bg-purple-600 text-white'
                : 'bg-white/5 text-gray-400 hover:text-white'
                }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 glass rounded-xl border border-card-border"></div>
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center border border-card-border">
          <ClipboardDocumentListIcon className="w-12 h-12 mx-auto text-gray-500 mb-4" />
          <p className="text-gray-400">No {statusFilter !== 'all' ? statusFilter : ''} applications found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div key={app.id} className="glass rounded-xl p-4 sm:p-6 border border-card-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="font-medium text-white">
                      {app.user.firstName} {app.user.lastName}
                    </span>
                    {getStatusBadge(app.status)}
                  </div>
                  <p className="text-sm text-gray-400 mb-1">{app.user.email}</p>
                  {app.businessName && (
                    <p className="text-sm text-gray-300">
                      <span className="text-gray-500">Business:</span> {app.businessName}
                    </p>
                  )}
                  {app.businessDescription && (
                    <p className="text-sm text-gray-400 mt-1 line-clamp-2">{app.businessDescription}</p>
                  )}
                  <p className="text-xs text-gray-500 mt-2">
                    Submitted: {new Date(app.submittedAt).toLocaleDateString()}
                    {app.reviewedAt && ` ΓÇó Reviewed: ${new Date(app.reviewedAt).toLocaleDateString()}`}
                  </p>
                  {app.reason && (
                    <p className="text-xs text-red-400 mt-1">Rejection reason: {app.reason}</p>
                  )}
                </div>
                {app.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApprove(app.id)}
                      className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-1"
                    >
                      <CheckCircleIcon className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => handleReject(app.id)}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-1"
                    >
                      <XCircleIcon className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const CURRENCY_OPTIONS = [
  { code: 'USD', name: 'US Dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British Pound' },
  { code: 'JPY', name: 'Japanese Yen' },
  { code: 'CAD', name: 'Canadian Dollar' },
  { code: 'AUD', name: 'Australian Dollar' },
  { code: 'CHF', name: 'Swiss Franc' },
  { code: 'CNY', name: 'Chinese Yuan' },
  { code: 'INR', name: 'Indian Rupee' },
  { code: 'MYR', name: 'Malaysian Ringgit' },
  { code: 'SGD', name: 'Singapore Dollar' },
  { code: 'HKD', name: 'Hong Kong Dollar' },
  { code: 'THB', name: 'Thai Baht' },
  { code: 'IDR', name: 'Indonesian Rupiah' },
  { code: 'PHP', name: 'Philippine Peso' },
]

export function ConfigTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [config, setConfig] = useState<any>(null)
  const [platformFee, setPlatformFee] = useState('')
  const [referralBonus, setReferralBonus] = useState('')
  const [defaultCurrency, setDefaultCurrency] = useState('USD')
  const [termsContent, setTermsContent] = useState('')
  const [privacyContent, setPrivacyContent] = useState('')
  const [loading, setLoading] = useState(true)
  const { fetchPlatformDefault } = useCurrencyStore()

  useEffect(() => {
    fetchConfig()
  }, [])

  const fetchConfig = async () => {
    try {
      const res = await api.get('/admin/config')
      setConfig(res.data)
      setPlatformFee(res.data.platformFee.toString())
      setReferralBonus(res.data.referralBonus.toString())
      setDefaultCurrency(res.data.defaultCurrency || 'USD')
      setTermsContent(res.data.termsContent || '')
      setPrivacyContent(res.data.privacyContent || '')
    } catch (error) {
      console.error('Failed to fetch config:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()

    const result = await confirmAction({
      title: 'Save Configuration',
      description: 'Are you sure you want to update the platform configuration? This will affect fees and currency for all users.',
      confirmText: 'Save Changes',
      variant: 'warning',
    })

    if (!result.confirmed) return

    try {
      await api.put('/admin/config', {
        platformFee: parseFloat(platformFee),
        referralBonus: parseFloat(referralBonus),
        defaultCurrency,
        termsContent,
        privacyContent,
      })
      await fetchPlatformDefault() // Re-fetch currency + rates from backend
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('announcement:updated'))
      }
      snackbar.success('Configuration saved')
      fetchConfig()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update config')
    }
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Platform Configuration</h2>
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-24 glass rounded-xl border border-card-border"></div>
          ))}
        </div>
      ) : (
        <div className="glass rounded-2xl p-6 border border-card-border">
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Platform Fee (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={platformFee}
                onChange={(e) => setPlatformFee(e.target.value)}
                required
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Referral Bonus (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={referralBonus}
                onChange={(e) => setReferralBonus(e.target.value)}
                required
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Default Display Currency</label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              >
                {CURRENCY_OPTIONS.map((curr) => (
                  <option key={curr.code} value={curr.code} className="bg-gray-900">
                    {curr.code} - {curr.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">This currency is used across the entire platform.</p>
            </div>

            <div className="pt-6 border-t border-card-border">
              <h3 className="text-lg font-semibold mb-4">Legal Content</h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Terms of Service</label>
                  <textarea
                    value={termsContent}
                    onChange={(e) => setTermsContent(e.target.value)}
                    rows={10}
                    placeholder="Enter Terms of Service content..."
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white font-mono text-sm"
                  />
                  <p className="text-xs text-gray-500 mt-1">Accepts Markdown/HTML or plain text</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Privacy Policy</label>
                  <textarea
                    value={privacyContent}
                    onChange={(e) => setPrivacyContent(e.target.value)}
                    rows={10}
                    placeholder="Enter Privacy Policy content..."
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white font-mono text-sm"
                  />
                  <p className="text-xs text-gray-500 mt-1">Accepts Markdown/HTML or plain text</p>
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all"
            >
              Update Config
            </button>
          </form>

          <AnnouncementBarSettings />
        </div>
      )}
    </div>
  )
}

export function ProductsTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { currency, convertPrice } = useCurrencyStore()
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all') // all, active, archived

  useEffect(() => {
    fetchProducts()
  }, [])

  const fetchProducts = async () => {
    try {
      setLoading(true)
      const res = await api.get('/admin/products')
      setProducts(res.data)
    } catch (error) {
      console.error('Failed to fetch products:', error)
      snackbar.error('Failed to fetch products')
    } finally {
      setLoading(false)
    }
  }

  const handleArchive = async (product: any) => {
    const result = await confirmAction({
      title: 'Archive Product',
      description: 'The listing will be hidden from the storefront but preserved in history.',
      confirmText: 'Archive Listing',
      variant: 'info'
    })

    if (!result.confirmed) return

    try {
      const res = await api.delete(`/products/${product.id}?mode=archive`)
      snackbar.success(res.data.message || 'Product archived successfully')
      setProducts(prev => prev.map(p =>
        p.id === product.id ? { ...p, isDeleted: true } : p
      ))
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to archive product')
    }
  }

  const handleRestore = async (product: any) => {
    const result = await confirmAction({
      title: 'Restore Product',
      description: 'This listing will be visible to buyers again.',
      confirmText: 'Restore Listing',
      variant: 'success'
    })

    if (!result.confirmed) return

    try {
      // Assuming restoration is an update or a special restore endpoint. 
      // Based on the archive mode being a delete query, let's see if there's an update mode.
      // If no specific restore endpoint is known, usually it's just updating isDeleted: false.
      await api.put(`/admin/products/${product.id}`, { isDeleted: false })
      snackbar.success('Product restored successfully')
      setProducts(prev => prev.map(p =>
        p.id === product.id ? { ...p, isDeleted: false } : p
      ))
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to restore product')
    }
  }

  const handlePermanentDelete = async (product: any) => {
    const result = await confirmAction({
      title: 'Permanently Delete Product',
      description: 'This will completely wipe the listing and all history. This action is irreversible!',
      confirmText: 'Permanently Delete',
      variant: 'danger'
    })

    if (!result.confirmed) return

    try {
      const res = await api.delete(`/products/${product.id}?mode=permanent`)
      snackbar.success(res.data.message || 'Product deleted permanently')
      setProducts(prev => prev.filter(p => p.id !== product.id))
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete product')
    }
  }

  const filteredProducts = products.filter(p => {
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && !p.isDeleted) ||
      (statusFilter === 'archived' && p.isDeleted)

    if (!searchQuery.trim()) return matchesStatus

    const query = searchQuery.toLowerCase()
    const matchesSearch =
      p.title.toLowerCase().includes(query) ||
      p.seller.firstName.toLowerCase().includes(query) ||
      p.seller.lastName.toLowerCase().includes(query) ||
      p.seller.email.toLowerCase().includes(query)

    return matchesStatus && matchesSearch
  })

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-8">
        <h2 className="text-3xl font-bold">Manage Products</h2>
        <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto">
          <input
            type="text"
            placeholder="Search products or sellers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-4 py-2 bg-white/5 border border-card-border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none w-full sm:w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 bg-white/5 border border-card-border rounded-xl focus:ring-2 focus:ring-purple-500 outline-none text-gray-300"
          >
            <option value="all" className="bg-gray-900">All Status</option>
            <option value="active" className="bg-gray-900">Active Only</option>
            <option value="archived" className="bg-gray-900">Archived Only</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-[400px] glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-12 glass rounded-2xl border border-card-border text-gray-400">
          No products found matching your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <div key={product.id} className={`glass rounded-2xl p-6 border transition-all relative overflow-hidden ${product.isDeleted ? 'opacity-60 grayscale-[0.5] border-gray-700' : 'border-card-border hover:border-purple-800/50'
              }`}>
              {product.isDeleted && (
                <div className="absolute top-4 right-4 z-10">
                  <span className="px-2 py-1 bg-gray-900/80 text-gray-400 text-[10px] font-bold uppercase tracking-widest rounded border border-gray-700">
                    Archived
                  </span>
                </div>
              )}

              <div className="flex gap-4 mb-4">
                {product.imageUrl ? (
                  <img src={product.imageUrl} alt={product.title} className="w-16 h-16 object-cover rounded-xl border border-card-border" />
                ) : (
                  <div className="w-16 h-16 bg-white/5 rounded-xl border border-card-border flex items-center justify-center">
                    <CubeIcon className="w-8 h-8 text-gray-600" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-lg truncate" title={product.title}>{product.title}</h3>
                  <p className="text-sm text-purple-400 font-medium">
                    {convertPrice(Number(product.price))}
                  </p>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-2 text-sm">
                  <BuildingStorefrontIcon className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-400">Seller:</span>
                  <span className="text-white truncate max-w-[150px]">{product.seller.firstName} {product.seller.lastName}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-500 italic">
                  <span>{product.seller.email}</span>
                </div>
                <div className="flex justify-between text-xs pt-2 border-t border-white/5">
                  <div className="text-gray-500">
                    Stock: <span className="text-gray-300 font-mono">{product.stock}</span>
                  </div>
                  <div className="text-gray-500">
                    Sales: <span className="text-gray-300 font-mono">{product._count.orderItems}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                {product.isDeleted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRestore(product)}
                      className="flex-1 py-2 bg-green-500/10 hover:bg-green-500/20 text-green-500 rounded-lg text-sm font-bold transition-all border border-green-500/20"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePermanentDelete(product)}
                      className="flex-1 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-sm font-bold transition-all border border-red-500/30"
                    >
                      Delete Forever
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleArchive(product)}
                      className="flex-1 py-2 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg text-sm font-bold transition-all border border-card-border"
                    >
                      Archive
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(product)}
                      className="flex-1 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-sm font-bold transition-all border border-red-500/20"
                    >
                      Delete
                    </button>
                  </>
                )}
                <Link
                  href={`/products/${product.id}`}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 text-gray-300 rounded-lg border border-card-border transition-all flex items-center justify-center"
                >
                  View
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
