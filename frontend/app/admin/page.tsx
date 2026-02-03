'use client'


import { useEffect, useState } from 'react'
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
} from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import { formatCurrency } from '@/src/lib/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import { useAdminNotifications } from '@/src/hooks/useNotifications'
import { useCategoryStore } from '@/src/store/category'
import DisputeDetailModal from '@/src/components/DisputeDetailModal'
import DeleteListingModal from '@/src/components/DeleteListingModal'
import ConfirmModal from '@/src/components/ConfirmModal'

export default function AdminPage() {
  const router = useRouter()
  const { user } = useAuthStore()
  const { getAdminSymbol } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [activeTab, setActiveTab] = useState('stats')
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  // Notifications
  const { counts, markAsViewed } = useAdminNotifications()

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return

    // Check authentication and admin status
    if (!user) {
      router.push('/login')
      return
    }
    if (!user.isAdmin) {
      router.push('/dashboard')
      return
    }
    // User is authenticated and is admin
    setLoading(false)
    fetchStats()
  }, [user, router, mounted])

  // Handle badge marking
  useEffect(() => {
    if (activeTab === 'users' && counts.users > 0) {
      markAsViewed('users')
    }
    if (activeTab === 'orders' && counts.orders > 0) {
      markAsViewed('orders')
    }
  }, [activeTab, counts.users, counts.orders])

  const fetchStats = async () => {
    try {
      const res = await api.get('/admin/stats')
      setStats(res.data)
    } catch (error) {
      console.error('Failed to fetch stats:', error)
    }
  }

  // Show loading screen while checking auth or if not mounted yet
  if (!mounted || loading || !user || !user.isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-white text-xl">Loading...</div>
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
                  className={`px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-medium transition-all duration-200 flex items-center gap-2 whitespace-nowrap text-sm sm:text-base ${activeTab === tab.id
                    ? 'bg-accent-cyan text-black'
                    : 'text-gray-400 hover:text-white hover:bg-card'
                    }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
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
            <StatCard title="Total Revenue" value={`${adminSymbol}${Number(stats.totalRevenue).toFixed(2)}`} icon={CurrencyDollarIcon} gradient="from-green-500 to-emerald-600" />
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

function UsersTab() {
  const snackbar = useSnackbar()
  const { user: currentUser } = useAuthStore()
  const { getAdminSymbol } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingUser, setEditingUser] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({
    email: '',
    password: '',
    isAdmin: false,
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [banForm, setBanForm] = useState({
    reason: '',
  })
  const [banningUser, setBanningUser] = useState<string | null>(null)
  const [confirmSellerToggle, setConfirmSellerToggle] = useState<{ id: string, value: boolean } | null>(null)
  const [confirmEditUser, setConfirmEditUser] = useState<string | null>(null)
  const [isUsersActionLoading, setIsUsersActionLoading] = useState(false)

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

  const handleToggleSeller = async () => {
    if (!confirmSellerToggle) return
    setIsUsersActionLoading(true)
    const { id, value } = confirmSellerToggle
    try {
      await api.put(`/admin/users/${id}`, { isSeller: !value })
      fetchUsers()
      snackbar.success('User status updated')
      setConfirmSellerToggle(null)
    } catch (error) {
      snackbar.error('Could not update user status')
    } finally {
      setIsUsersActionLoading(false)
    }
  }

  const handleBanUser = async () => {
    if (!banningUser) return
    const userToBan = users.find(u => u.id === banningUser)
    if (!userToBan) return

    const isCurrentlyBanned = userToBan.isBanned
    // Only require reason when banning (not when unbanning)
    if (!isCurrentlyBanned && !banForm.reason.trim()) {
      snackbar.warning('Please provide a ban reason')
      return
    }

    setIsUsersActionLoading(true)
    try {
      await api.put(`/admin/users/${banningUser}`, {
        isBanned: !isCurrentlyBanned,
        banReason: isCurrentlyBanned ? null : banForm.reason, // Clear reason when unbanning, set when banning
      })
      setBanningUser(null)
      setBanForm({ reason: '' })
      fetchUsers()
      snackbar.success(isCurrentlyBanned ? 'User unbanned' : 'User banned')
    } catch (error) {
      snackbar.error('Failed to update ban status')
    } finally {
      setIsUsersActionLoading(false)
    }
  }

  const handleEditUser = async () => {
    if (!confirmEditUser) return
    setIsUsersActionLoading(true)
    try {
      const userToEdit = users.find(u => u.id === confirmEditUser)

      // Prevent admins from removing their own admin status
      if (currentUser && confirmEditUser === currentUser.id && userToEdit?.isAdmin && !editForm.isAdmin) {
        snackbar.error('You cannot remove your own admin status')
        setConfirmEditUser(null)
        return
      }

      const updateData: any = {}
      if (editForm.email) updateData.email = editForm.email
      if (editForm.password) updateData.password = editForm.password

      // Only update isAdmin if not editing yourself, or if you're keeping yourself as admin
      if (!(currentUser && confirmEditUser === currentUser.id)) {
        updateData.isAdmin = editForm.isAdmin
      } else if (editForm.isAdmin) {
        // If editing yourself and keeping admin status, allow it
        updateData.isAdmin = editForm.isAdmin
      }

      await api.put(`/admin/users/${confirmEditUser}`, updateData)
      setEditingUser(null)
      setConfirmEditUser(null)
      setEditForm({ email: '', password: '', isAdmin: false })
      fetchUsers()
      snackbar.success('User updated successfully')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update user')
    } finally {
      setIsUsersActionLoading(false)
    }
  }

  // Filter users based on search query
  const filteredUsers = users.filter((user) => {
    if (!searchQuery.trim()) return true
    const query = searchQuery.toLowerCase()
    const fullName = `${user.firstName} ${user.lastName}`.toLowerCase()
    const email = user.email.toLowerCase()
    return fullName.includes(query) || email.includes(query)
  })

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Users</h2>
        <div className="w-full sm:w-auto sm:max-w-md">
          <div className="relative">
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 pl-10 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 text-sm"
            />
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          </div>
        </div>
      </div>
      {loading ? (
        <div className="text-center py-12">Loading...</div>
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
                  <p className="text-sm text-gray-500 mt-1">
                    Balance: {adminSymbol}{Number(user.wallet?.balance || 0).toFixed(2)}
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
                      onClick={() => setConfirmSellerToggle({ id: user.id, value: user.isSeller })}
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
                      onClick={() => {
                        setBanningUser(banningUser === user.id ? null : user.id)
                        setBanForm({ reason: '' })
                      }}
                      className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${user.isBanned
                        ? 'bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30'
                        : 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30'
                        }`}
                    >
                      {user.isBanned ? 'Unban' : 'Ban'}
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
                      onClick={() => {
                        const updateData: any = {}
                        if (editForm.email) updateData.email = editForm.email
                        if (editForm.password) updateData.password = editForm.password

                        if (Object.keys(updateData).length === 0 || (!editForm.email && !editForm.password)) {
                          snackbar.warning('Please enter email or password to update')
                          return
                        }
                        setConfirmEditUser(user.id)
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg text-sm font-medium transition-all"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              )}

              {/* Ban Form */}
              {banningUser === user.id && (
                <div className="mt-4 p-4 bg-white/5 rounded-lg border border-card-border">
                  <h4 className="font-semibold mb-3">{user.isBanned ? 'Unban User' : 'Ban User'}</h4>
                  {!user.isBanned && (
                    <div className="mb-3">
                      <label className="block text-sm font-medium mb-1 text-gray-300">Ban Reason</label>
                      <textarea
                        value={banForm.reason}
                        onChange={(e) => setBanForm({ reason: e.target.value })}
                        placeholder="Enter reason for banning this user..."
                        required
                        rows={3}
                        className="w-full px-3 py-2 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white text-sm"
                      />
                    </div>
                  )}
                  <button
                    onClick={() => {
                      if (!user.isBanned && !banForm.reason.trim()) {
                        snackbar.warning('Please provide a ban reason')
                        return
                      }
                      setBanningUser(user.id)
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${user.isBanned
                      ? 'bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30'
                      : 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30'
                      }`}
                  >
                    {user.isBanned ? 'Confirm Unban' : 'Confirm Ban'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={!!confirmSellerToggle}
        onClose={() => setConfirmSellerToggle(null)}
        onConfirm={handleToggleSeller}
        title="Toggle Seller Status"
        description={`Are you sure you want to ${confirmSellerToggle?.value ? 'remove' : 'grant'} seller privileges for this user?`}
        isLoading={isUsersActionLoading}
      />

      <ConfirmModal
        isOpen={!!banningUser}
        onClose={() => setBanningUser(null)}
        onConfirm={handleBanUser}
        title={users.find(u => u.id === banningUser)?.isBanned ? "Unban User" : "Ban User"}
        description={users.find(u => u.id === banningUser)?.isBanned
          ? "Are you sure you want to unban this user? They will regain access to their account."
          : `Are you sure you want to ban this user? Reason: ${banForm.reason}`}
        variant={users.find(u => u.id === banningUser)?.isBanned ? "success" : "danger"}
        confirmText={users.find(u => u.id === banningUser)?.isBanned ? "Unban" : "Ban"}
        isLoading={isUsersActionLoading}
      />

      <ConfirmModal
        isOpen={!!confirmEditUser}
        onClose={() => setConfirmEditUser(null)}
        onConfirm={handleEditUser}
        title="Update User"
        description="Are you sure you want to save these changes to the user's account?"
        confirmText="Save Changes"
        isLoading={isUsersActionLoading}
      />
    </div>
  )
}

function CategoriesTab() {
  const snackbar = useSnackbar()
  const { categories, fetchCategories, loading } = useCategoryStore()
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({ name: '', slug: '', description: '' })
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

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

  const handleDelete = async () => {
    if (!deletingId) return
    setIsDeleting(true)
    try {
      await api.delete(`/categories/${deletingId}`)
      fetchCategories(true)
      snackbar.success('Category deleted')
      setDeletingId(null)
    } catch (error) {
      snackbar.error('Failed to delete category')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="animate-slide-up">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Categories</h2>
        <button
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
        <div className="text-center py-12">Loading...</div>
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
                onClick={() => setDeletingId(cat.id)}
                className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors border border-red-500/30"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        title="Delete Category"
        description="Are you sure you want to delete this category? This action cannot be undone."
        variant="danger"
        confirmText="Delete"
        isLoading={isDeleting}
      />
    </div>
  )
}

function OrdersTab() {
  const snackbar = useSnackbar()
  const { getAdminSymbol } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)

  useEffect(() => {
    fetchOrders()
  }, [])

  const fetchOrders = async () => {
    try {
      const res = await api.get('/admin/orders')
      setOrders(res.data)
    } catch (error) {
      console.error('Failed to fetch orders:', error)
    } finally {
      setLoading(false)
    }
  }

  // Filter orders based on search and status
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter

    if (!searchQuery.trim()) return matchesStatus

    const query = searchQuery.toLowerCase()
    const orderId = order.id.toLowerCase()
    const buyerName = `${order.buyer.firstName} ${order.buyer.lastName}`.toLowerCase()
    const buyerEmail = order.buyer.email?.toLowerCase() || ''
    const sellerName = `${order.seller.firstName} ${order.seller.lastName}`.toLowerCase()
    const sellerEmail = order.seller.email?.toLowerCase() || ''

    const matchesSearch = orderId.includes(query) ||
      buyerName.includes(query) ||
      buyerEmail.includes(query) ||
      sellerName.includes(query) ||
      sellerEmail.includes(query)

    return matchesStatus && matchesSearch
  })

  // Get unique statuses for filter
  const statuses = ['all', ...Array.from(new Set(orders.map(o => o.status)))]

  // Calculate stats
  const totalRevenue = filteredOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0)
  const totalFees = filteredOrders.reduce((sum, o) => sum + Number(o.platformFee || 0), 0)

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">All Orders</h2>

        {/* Stats Summary */}
        <div className="flex gap-4 text-sm">
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Orders:</span>{' '}
            <span className="font-bold text-white">{filteredOrders.length}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Revenue:</span>{' '}
            <span className="font-bold text-green-400">{adminSymbol}{totalRevenue.toFixed(2)}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Fees:</span>{' '}
            <span className="font-bold text-accent-cyan">{adminSymbol}{totalFees.toFixed(2)}</span>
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
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
        >
          {statuses.map((status) => (
            <option key={status} value={status} className="bg-gray-900">
              {status === 'all' ? 'All Statuses' : status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : filteredOrders.length === 0 ? (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <p className="text-gray-400">
            {searchQuery || statusFilter !== 'all' ? 'No orders match your search' : 'No orders yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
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
                      {new Date(order.createdAt).toLocaleString()} • {order.paymentMethod || 'wallet'}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xl font-bold text-white">{adminSymbol}{Number(order.totalAmount).toFixed(2)}</p>
                    <p className="text-sm text-gray-400">
                      Fee: <span className="text-accent-cyan">{adminSymbol}{Number(order.platformFee || 0).toFixed(2)}</span>
                    </p>
                    <span className={`inline-block mt-2 px-3 py-1 rounded-lg text-xs font-medium ${order.status === 'completed' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                      order.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                        order.status === 'refunded' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                          'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                      }`}>
                      {order.status}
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
                              Qty: {item.quantity} × {adminSymbol}{Number(item.price).toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <p className="font-bold">{adminSymbol}{(Number(item.price) * item.quantity).toFixed(2)}</p>
                      </div>
                    ))}
                  </div>

                  {/* Order Summary */}
                  <div className="mt-4 pt-4 border-t border-card-border grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500">Total Amount</p>
                      <p className="font-bold text-lg">{adminSymbol}{Number(order.totalAmount).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Platform Fee</p>
                      <p className="font-bold text-lg text-accent-cyan">{adminSymbol}{Number(order.platformFee || 0).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Seller Received</p>
                      <p className="font-bold text-lg text-green-400">{adminSymbol}{Number(order.sellerAmount || 0).toFixed(2)}</p>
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
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function TransactionsTab() {
  const { getAdminSymbol } = useCurrencyStore()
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
            <span className="font-bold text-green-400">+{adminSymbol}{totalPositive.toFixed(2)}</span>
          </div>
          <div className="glass px-4 py-2 rounded-lg border border-card-border">
            <span className="text-gray-400">Out:</span>{' '}
            <span className="font-bold text-red-400">{adminSymbol}{totalNegative.toFixed(2)}</span>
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
        <div className="text-center py-12">Loading...</div>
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
                        • Order: <code className="text-gray-400">#{tx.order.id?.slice(0, 8)}</code>
                      </span>
                    )}
                  </p>
                </div>
                <p className={`font-bold text-xl flex-shrink-0 ${Number(tx.amount) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                  {Number(tx.amount) >= 0 ? '+' : ''}{adminSymbol}{Number(tx.amount).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function WithdrawalsTab({ onUpdate }: { onUpdate: () => void }) {
  const snackbar = useSnackbar()
  const { getAdminSymbol } = useCurrencyStore()
  const adminSymbol = getAdminSymbol()
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [isActionLoading, setIsActionLoading] = useState(false)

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

  const handleApprove = async () => {
    if (!approvingId) return

    setIsActionLoading(true)
    try {
      await api.post(`/admin/withdrawals/${approvingId}/approve`, {})
      fetchWithdrawals()
      onUpdate()
      snackbar.success('Withdrawal approved')
      setApprovingId(null)
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to approve withdrawal')
    } finally {
      setIsActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!rejectingId) return
    if (!rejectReason.trim()) {
      snackbar.warning('Please provide a reason for rejection')
      return
    }

    setIsActionLoading(true)
    try {
      await api.post(`/admin/withdrawals/${rejectingId}/reject`, {
        reason: rejectReason,
      })
      setRejectingId(null)
      setRejectReason('')
      fetchWithdrawals()
      onUpdate()
      snackbar.success('Withdrawal rejected. Funds returned to user.')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to reject withdrawal')
    } finally {
      setIsActionLoading(false)
    }
  }

  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending')
  const completedWithdrawals = withdrawals.filter(w => w.status !== 'pending')

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Withdrawals</h2>

      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : (
        <>
          {/* Pending Withdrawals */}
          <div className="mb-8">
            <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span className="w-3 h-3 bg-yellow-400 rounded-full animate-pulse"></span>
              Pending Withdrawals ({pendingWithdrawals.length})
            </h3>
            {pendingWithdrawals.length === 0 ? (
              <div className="glass rounded-2xl p-6 border border-card-border text-center text-gray-400">
                No pending withdrawals
              </div>
            ) : (
              <div className="space-y-4">
                {pendingWithdrawals.map((withdrawal) => (
                  <div key={withdrawal.id} className="glass rounded-2xl p-6 border border-yellow-500/30">
                    <div className="flex flex-col sm:flex-row justify-between gap-4 mb-4">
                      <div>
                        <p className="font-semibold text-lg">
                          {withdrawal.user.firstName} {withdrawal.user.lastName}
                        </p>
                        <p className="text-sm text-gray-400">{withdrawal.user.email}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          Current Balance: {adminSymbol}{Number(withdrawal.user.wallet?.balance || 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-yellow-400">
                          {adminSymbol}{Number(withdrawal.amount).toFixed(2)}
                        </p>
                        <p className="text-sm text-gray-500">
                          {new Date(withdrawal.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => setApprovingId(withdrawal.id)}
                        disabled={isActionLoading || !!approvingId || !!rejectingId}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium transition-all disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => setRejectingId(withdrawal.id)}
                        disabled={isActionLoading || !!approvingId || !!rejectingId}
                        className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 rounded-lg text-sm font-medium transition-all"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <ConfirmModal
            isOpen={!!approvingId}
            onClose={() => setApprovingId(null)}
            onConfirm={handleApprove}
            title="Approve Withdrawal"
            description="Are you sure you want to approve this withdrawal? This action cannot be undone."
            confirmText="Approve"
            isLoading={isActionLoading}
          />

          <ConfirmModal
            isOpen={!!rejectingId && !approvingId}
            onClose={() => {
              setRejectingId(null)
              setRejectReason('')
            }}
            onConfirm={handleReject}
            title="Reject Withdrawal"
            description="Please provide a reason for rejecting this withdrawal. Funds will be returned to the user's wallet."
            variant="danger"
            confirmText="Reject"
            isLoading={isActionLoading}
          >
            <div className="mt-4">
              <label className="block text-sm font-medium mb-2 text-gray-300">
                Rejection Reason
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain why this withdrawal is being rejected..."
                rows={3}
                className="w-full px-4 py-3 bg-white/5 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-white placeholder-gray-500"
              />
            </div>
          </ConfirmModal>

          {/* Completed/Rejected Withdrawals */}
          <div>
            <h3 className="text-xl font-semibold mb-4">History</h3>
            {completedWithdrawals.length === 0 ? (
              <div className="glass rounded-2xl p-6 border border-card-border text-center text-gray-400">
                No withdrawal history
              </div>
            ) : (
              <div className="space-y-3">
                {completedWithdrawals.map((withdrawal) => (
                  <div key={withdrawal.id} className={`glass rounded-xl p-4 border ${withdrawal.status === 'completed' ? 'border-green-500/30' :
                    withdrawal.status === 'rejected' ? 'border-red-500/30' : 'border-card-border'
                    }`}>
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-semibold">
                          {withdrawal.user.firstName} {withdrawal.user.lastName}
                        </p>
                        <p className="text-sm text-gray-400">{withdrawal.user.email}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(withdrawal.createdAt).toLocaleDateString()}
                        </p>
                        {withdrawal.reason && (
                          <p className="text-sm text-red-400 mt-2">
                            Reason: {withdrawal.reason}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-lg">
                          {adminSymbol}{Number(withdrawal.amount).toFixed(2)}
                        </p>
                        <span className={`inline-block px-2 py-1 text-xs rounded ${withdrawal.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                          withdrawal.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                            withdrawal.status === 'cancelled' ? 'bg-gray-500/20 text-gray-400' :
                              'bg-yellow-500/20 text-yellow-400'
                          }`}>
                          {withdrawal.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function DisputesTab() {
  const snackbar = useSnackbar()
  const [disputes, setDisputes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null)
  const [resolving, setResolving] = useState<string | null>(null)
  const [resolutionTexts, setResolutionTexts] = useState<{ [key: string]: string }>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  useEffect(() => {
    fetchDisputes()
  }, [])

  const fetchDisputes = async () => {
    try {
      const res = await api.get('/admin/disputes')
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
  const openCount = disputes.filter(d => d.status === 'open').length
  const resolvedCount = disputes.filter(d => d.status === 'resolved').length

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Disputes</h2>

        {/* Stats */}
        <div className="flex gap-4 text-sm">
          <div className="glass px-4 py-2 rounded-lg border border-yellow-500/30">
            <span className="text-gray-400">Open:</span>{' '}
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
          <option value="open" className="bg-gray-900">Open</option>
          <option value="resolved" className="bg-gray-900">Resolved</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : filteredDisputes.length === 0 ? (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <p className="text-gray-400">
            {searchQuery || statusFilter !== 'all' ? 'No disputes match your search' : 'No disputes yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDisputes.map((dispute) => (
            <div key={dispute.id} className={`glass rounded-2xl p-6 border ${dispute.status === 'open' ? 'border-yellow-500/30' : 'border-green-500/30'
              }`}>
              <div className="flex flex-col sm:flex-row justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <p className="font-semibold text-lg font-mono">Order #{dispute.orderId}</p>
                    <button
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
                <span className={`px-4 py-2 rounded-lg text-sm font-medium h-fit ${dispute.status === 'resolved' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                  dispute.status === 'open' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                    'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                  }`}>
                  {dispute.status === 'open' ? '⏳ Open' : '✓ Resolved'}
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

function SellerApplicationsTab({ onUpdate }: { onUpdate: () => void }) {
  const snackbar = useSnackbar()
  const [applications, setApplications] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [rejectingAppId, setRejectingAppId] = useState<string | null>(null)
  const [approvingAppId, setApprovingAppId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [isActionLoading, setIsActionLoading] = useState(false)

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

  const handleApprove = async () => {
    if (!approvingAppId) return
    setIsActionLoading(true)
    try {
      await api.post(`/seller-applications/admin/${approvingAppId}/approve`)
      snackbar.success('Seller application approved')
      setApprovingAppId(null)
      fetchApplications()
      onUpdate()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to approve application')
    } finally {
      setIsActionLoading(false)
    }
  }

  const handleReject = async () => {
    if (!rejectingAppId) return
    setIsActionLoading(true)
    try {
      await api.post(`/seller-applications/admin/${rejectingAppId}/reject`, {
        reason: rejectReason || undefined,
      })
      snackbar.success('Seller application rejected')
      setRejectingAppId(null)
      setRejectReason('')
      fetchApplications()
      onUpdate()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to reject application')
    } finally {
      setIsActionLoading(false)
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
        <div className="text-center py-12">Loading...</div>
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
                    {app.reviewedAt && ` • Reviewed: ${new Date(app.reviewedAt).toLocaleDateString()}`}
                  </p>
                  {app.reason && (
                    <p className="text-xs text-red-400 mt-1">Rejection reason: {app.reason}</p>
                  )}
                </div>
                {app.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setApprovingAppId(app.id)}
                      disabled={isActionLoading || !!approvingAppId || !!rejectingAppId}
                      className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      <CheckCircleIcon className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => setRejectingAppId(app.id)}
                      disabled={isActionLoading || !!approvingAppId || !!rejectingAppId}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium transition-colors flex items-center gap-1 disabled:opacity-50"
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

      <ConfirmModal
        isOpen={!!approvingAppId}
        onClose={() => setApprovingAppId(null)}
        onConfirm={handleApprove}
        title="Approve Seller Application"
        description="Are you sure you want to approve this seller application? The user will be granted seller permissions immediately."
        confirmText="Approve"
        isLoading={isActionLoading}
      />

      <ConfirmModal
        isOpen={!!rejectingAppId}
        onClose={() => {
          setRejectingAppId(null)
          setRejectReason('')
        }}
        onConfirm={handleReject}
        title="Reject Seller Application"
        description="Please provide a reason for rejecting this application. This helps the user understand what they need to improve."
        variant="danger"
        confirmText="Reject"
        isLoading={isActionLoading}
      >
        <div className="mt-4">
          <label className="block text-sm font-medium mb-2 text-gray-300">
            Rejection Reason (Optional)
          </label>
          <textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why this application is being rejected..."
            rows={3}
            className="w-full px-4 py-3 bg-white/5 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-white placeholder-gray-500"
          />
        </div>
      </ConfirmModal>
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

function ConfigTab() {
  const snackbar = useSnackbar()
  const [config, setConfig] = useState<any>(null)
  const [platformFee, setPlatformFee] = useState('')
  const [referralBonus, setReferralBonus] = useState('')
  const [defaultCurrency, setDefaultCurrency] = useState('USD')
  const [termsContent, setTermsContent] = useState('')
  const [privacyContent, setPrivacyContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const { setCurrency } = useCurrencyStore()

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

  const handleUpdate = async () => {
    setIsSaving(true)
    try {
      await api.put('/admin/config', {
        platformFee: parseFloat(platformFee),
        referralBonus: parseFloat(referralBonus),
        defaultCurrency,
        termsContent,
        privacyContent,
      })
      setCurrency(defaultCurrency)
      snackbar.success('Configuration saved')
      setShowConfirmModal(false)
      fetchConfig()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update config')
    } finally {
      setIsSaving(false)
    }
  }

  const handlePreUpdate = (e: React.FormEvent) => {
    e.preventDefault()
    setShowConfirmModal(true)
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Platform Configuration</h2>
      {loading ? (
        <div className="text-center py-12">Loading...</div>
      ) : (
        <div className="glass rounded-2xl p-6 border border-card-border">
          <form onSubmit={handlePreUpdate} className="space-y-4">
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
              <p className="text-xs text-gray-500 mt-1">This sets the default currency for new visitors. Users can change it in the header.</p>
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

          <ConfirmModal
            isOpen={showConfirmModal}
            onClose={() => setShowConfirmModal(false)}
            onConfirm={handleUpdate}
            title="Save Configuration"
            description="Are you sure you want to update the platform configuration? This will affect fees and currency for all users."
            isLoading={isSaving}
          />
        </div>
      )}
    </div>
  )
}

function ProductsTab() {
  const snackbar = useSnackbar()
  const { currency } = useCurrencyStore()
  const { user: currentUser } = useAuthStore()
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all') // all, active, archived

  // Delete State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [productToDelete, setProductToDelete] = useState<any>(null)
  const [isDeleting, setIsDeleting] = useState(false)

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

  const handleDeleteClick = (product: any) => {
    setProductToDelete(product)
    setIsDeleteModalOpen(true)
  }

  const handleConfirmDelete = async (mode: 'archive' | 'permanent') => {
    if (!productToDelete) return

    setIsDeleting(true)
    try {
      const res = await api.delete(`/products/${productToDelete.id}?mode=${mode}`)
      snackbar.success(res.data.message || 'Product deleted successfully')

      if (mode === 'permanent') {
        setProducts(prev => prev.filter(p => p.id !== productToDelete.id))
      } else {
        setProducts(prev => prev.map(p =>
          p.id === productToDelete.id ? { ...p, isDeleted: true } : p
        ))
      }
      setIsDeleteModalOpen(false)
      setProductToDelete(null)
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete product')
    } finally {
      setIsDeleting(false)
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
      p.seller.email.toLowerCase().includes(query) ||
      p.id.toLowerCase().includes(query)

    return matchesStatus && matchesSearch
  })

  return (
    <div className="animate-slide-up">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl font-bold">Manage Products</h2>
        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <input
              type="text"
              placeholder="Search products, sellers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2 pl-10 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white text-sm"
            />
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white text-sm"
          >
            <option value="all" className="bg-gray-900">All Statuses</option>
            <option value="active" className="bg-gray-900">Active Only</option>
            <option value="archived" className="bg-gray-900">Archived Only</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading products...</div>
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
                    {formatCurrency(Number(product.price), currency)}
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
                <button
                  onClick={() => handleDeleteClick(product)}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all border ${product.isDeleted
                    ? 'bg-red-500/10 hover:bg-red-500/20 text-red-500 border-red-500/20'
                    : 'bg-red-500 hover:bg-red-600 text-white border-transparent'
                    }`}
                >
                  {product.isDeleted ? 'Permanent Delete' : 'Delete'}
                </button>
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

      {/* Admin Delete Modal */}
      <DeleteListingModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        productTitle={productToDelete?.title || ''}
        isAdmin={true}
        orderCount={productToDelete?._count.orderItems || 0}
        isLoading={isDeleting}
      />
    </div>
  )
}
