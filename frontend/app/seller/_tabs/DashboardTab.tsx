'use client'

import React, { useEffect, useState } from 'react'
import { WalletIcon, PlusIcon, ShoppingBagIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'

export function DashboardTab({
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
            .catch(() => { })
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
