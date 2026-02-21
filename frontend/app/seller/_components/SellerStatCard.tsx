'use client'

import React from 'react'

export function SellerStatCard({ title, value, icon: Icon, gradient }: {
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
