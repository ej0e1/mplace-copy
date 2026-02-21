'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import {
    ChartBarIcon,
    UsersIcon,
    ClipboardDocumentListIcon,
    TagIcon,
    ShoppingBagIcon,
    CurrencyDollarIcon,
    BanknotesIcon,
    InformationCircleIcon,
    CubeIcon,
    CreditCardIcon,
    Cog6ToothIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline'
import { useAdminNotifications } from '@/src/hooks/useNotifications'

interface AdminSidebarProps {
    isOpen?: boolean
    onClose?: () => void
}

const navItems = [
    { href: '/admin', label: 'Dashboard', icon: ChartBarIcon },
    { href: '/admin/users', label: 'Users', icon: UsersIcon, badgeKey: 'users' },
    { href: '/admin/seller-apps', label: 'Seller Apps', icon: ClipboardDocumentListIcon, badgeKey: 'sellerApps' },
    { href: '/admin/categories', label: 'Categories', icon: TagIcon },
    { href: '/admin/orders', label: 'Orders', icon: ShoppingBagIcon, badgeKey: 'orders' },
    { href: '/admin/transactions', label: 'Transactions', icon: CurrencyDollarIcon },
    { href: '/admin/withdrawals', label: 'Withdrawals', icon: BanknotesIcon, badgeKey: 'withdrawals' },
    { href: '/admin/disputes', label: 'Disputes', icon: InformationCircleIcon, badgeKey: 'disputes' },
    { href: '/admin/products', label: 'Products', icon: CubeIcon },
    { href: '/admin/payment-gateways', label: 'Payment Gateways', icon: CreditCardIcon },
    { href: '/admin/config', label: 'Config', icon: Cog6ToothIcon },
]

export default function AdminSidebar({ isOpen = true, onClose }: AdminSidebarProps) {
    const pathname = usePathname()
    const { counts, markAsViewed } = useAdminNotifications()

    useEffect(() => {
        if (pathname === '/admin/users' && counts.users > 0) {
            markAsViewed('users')
        }
        if (pathname === '/admin/orders' && counts.orders > 0) {
            markAsViewed('orders')
        }
    }, [pathname, counts.users, counts.orders, markAsViewed])

    const isActive = (href: string) => {
        if (href === '/admin') return pathname === '/admin'
        return pathname.startsWith(href)
    }

    return (
        <>
            {/* Mobile overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
                    onClick={onClose}
                />
            )}

            {/* Sidebar */}
            <aside className={`
        fixed top-0 left-0 z-50 h-screen w-64 
        bg-background border-r border-white/10
        transform transition-transform duration-300 ease-in-out
        lg:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
                {/* Logo Area */}
                <div className="h-16 flex items-center justify-between px-6 border-b border-white/10">
                    <Link href="/admin" className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-purple-700 flex items-center justify-center">
                            <span className="text-white font-bold text-sm">A</span>
                        </div>
                        <span className="text-lg font-bold bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                            Admin Panel
                        </span>
                    </Link>

                    {/* Mobile close button */}
                    <button
                        onClick={onClose}
                        className="lg:hidden p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <XMarkIcon className="w-5 h-5 text-gray-400" />
                    </button>
                </div>

                {/* Navigation */}
                <nav className="p-4 space-y-1 overflow-y-auto h-[calc(100vh-4rem)]">
                    {navItems.map((item) => {
                        const Icon = item.icon
                        const active = isActive(item.href)
                        const badgeCount = item.badgeKey ? (counts as any)[item.badgeKey] || 0 : 0

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={onClose}
                                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium
                  transition-all duration-200 group
                  ${active
                                        ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                                        : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                                    }
                `}
                            >
                                <Icon className={`w-5 h-5 transition-transform group-hover:scale-110 ${active ? 'text-purple-400' : ''}`} />
                                <span className="flex-1">{item.label}</span>

                                {badgeCount > 0 && (
                                    <span className="px-2 py-0.5 text-xs bg-red-500 text-white rounded-full animate-pulse">
                                        {badgeCount}
                                    </span>
                                )}
                            </Link>
                        )
                    })}
                </nav>
            </aside>
        </>
    )
}
