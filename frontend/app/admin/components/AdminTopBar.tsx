'use client'

import { usePathname } from 'next/navigation'
import { Bars3Icon, ArrowRightOnRectangleIcon, Squares2X2Icon } from '@heroicons/react/24/outline'
import { useAuthStore } from '@/src/store/auth'
import { useRouter } from 'next/navigation'

interface AdminTopBarProps {
    onMenuClick?: () => void
}

const routeTitles: Record<string, string> = {
    '/admin': 'Dashboard',
    '/admin/users': 'Users',
    '/admin/seller-apps': 'Seller Applications',
    '/admin/categories': 'Categories',
    '/admin/orders': 'Orders',
    '/admin/transactions': 'Transactions',
    '/admin/withdrawals': 'Withdrawals',
    '/admin/disputes': 'Disputes',
    '/admin/products': 'Products',
    '/admin/config': 'Configuration',
}

export default function AdminTopBar({ onMenuClick }: AdminTopBarProps) {
    const pathname = usePathname()
    const router = useRouter()
    const { user, clearAuth } = useAuthStore()
    const isAdminUser = user?.isAdmin === true || (user as { role?: string } | null)?.role === 'ADMIN'

    const getTitle = () => {
        // Exact match first
        if (routeTitles[pathname]) return routeTitles[pathname]
        // Prefix match for nested routes
        const matchedRoute = Object.keys(routeTitles).find(route =>
            route !== '/admin' && pathname.startsWith(route)
        )
        return matchedRoute ? routeTitles[matchedRoute] : 'Admin Panel'
    }

    const handleLogout = () => {
        clearAuth()
        router.push('/login')
    }

    const handleUserView = () => {
        router.push('/dashboard')
    }

    return (
        <header className="fixed top-0 right-0 left-0 lg:left-64 z-40 h-16 bg-background/80 backdrop-blur-xl border-b border-white/10">
            <div className="h-full px-4 sm:px-6 flex items-center justify-between">
                {/* Left side */}
                <div className="flex items-center gap-4">
                    {/* Mobile menu button */}
                    <button
                        onClick={onMenuClick}
                        className="lg:hidden p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <Bars3Icon className="w-6 h-6 text-gray-400" />
                    </button>

                    {/* Page title */}
                    <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                        {getTitle()}
                    </h1>
                </div>

                {/* Right side */}
                <div className="flex items-center gap-4">
                    {/* Admin profile */}
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:block text-right">
                            <p className="text-sm font-medium text-white">
                                {user?.firstName} {user?.lastName}
                            </p>
                            <p className="text-xs text-gray-400">{user?.email}</p>
                        </div>

                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
                            <span className="text-white font-bold text-sm">
                                {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
                            </span>
                        </div>

                        {isAdminUser && (
                            <button
                                onClick={handleUserView}
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-white/20 hover:bg-white/10 transition-colors text-gray-200 hover:text-white text-xs sm:text-sm"
                                title="Go to User Dashboard"
                            >
                                <Squares2X2Icon className="w-4 h-4" />
                                <span>User View</span>
                            </button>
                        )}

                        <button
                            onClick={handleLogout}
                            className="p-2 hover:bg-white/10 rounded-lg transition-colors group"
                            title="Logout"
                        >
                            <ArrowRightOnRectangleIcon className="w-5 h-5 text-gray-400 group-hover:text-red-400 transition-colors" />
                        </button>
                    </div>
                </div>
            </div>
        </header>
    )
}
