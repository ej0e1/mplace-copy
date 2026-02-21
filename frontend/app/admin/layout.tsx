'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/src/store/auth'
import AdminSidebar from './components/AdminSidebar'
import AdminTopBar from './components/AdminTopBar'
import { Skeleton } from '@/src/components/Skeleton'

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const router = useRouter()
    const { user, isHydrated } = useAuthStore()
    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    useEffect(() => {
        if (!mounted || !isHydrated) return

        if (!user) {
            router.push('/login')
            return
        }

        if (!user.isAdmin) {
            router.push('/dashboard')
            return
        }
    }, [user?.id, user?.isAdmin, isHydrated, mounted, router])

    // Loading state
    if (!mounted || !isHydrated) {
        return (
            <div className="min-h-screen bg-background">
                <div className="fixed top-0 left-0 w-64 h-screen bg-background border-r border-white/10 hidden lg:block">
                    <div className="h-16 border-b border-white/10 flex items-center px-6">
                        <Skeleton className="h-8 w-32" />
                    </div>
                    <div className="p-4 space-y-2">
                        {[...Array(10)].map((_, i) => (
                            <Skeleton key={i} className="h-12 w-full rounded-xl" />
                        ))}
                    </div>
                </div>
                <div className="lg:ml-64">
                    <div className="h-16 border-b border-white/10 flex items-center px-6">
                        <Skeleton className="h-8 w-48" />
                    </div>
                    <div className="p-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            {[...Array(5)].map((_, i) => (
                                <Skeleton key={i} className="h-32 rounded-2xl" />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        )
    }

    // Auth check failed
    if (!user || !user.isAdmin) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <p className="text-gray-400">Redirecting...</p>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background text-white">
            {/* Sidebar */}
            <AdminSidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />

            {/* Top Bar */}
            <AdminTopBar onMenuClick={() => setSidebarOpen(true)} />

            {/* Main Content */}
            <main className="lg:ml-64 pt-16 min-h-screen">
                <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
                    {children}
                </div>
            </main>
        </div>
    )
}
