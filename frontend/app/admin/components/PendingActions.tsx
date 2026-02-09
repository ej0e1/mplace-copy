import Link from 'next/link'
import { ExclamationTriangleIcon, ClockIcon, DocumentTextIcon } from '@heroicons/react/24/outline'

interface PendingCounts {
    withdrawals: number
    sellerApps: number
    disputes: number
}

export default function PendingActions({ counts }: { counts: PendingCounts }) {
    const actions = [
        {
            title: 'Pending Withdrawals',
            count: counts.withdrawals,
            href: '/admin/withdrawals',
            icon: <ClockIcon className="w-6 h-6 text-yellow-500" />,
            color: 'bg-yellow-500/10 border-yellow-500/20 text-yellow-500',
        },
        {
            title: 'Seller Applications',
            count: counts.sellerApps,
            href: '/admin/seller-apps',
            icon: <DocumentTextIcon className="w-6 h-6 text-blue-500" />,
            color: 'bg-blue-500/10 border-blue-500/20 text-blue-500',
        },
        {
            title: 'Open Disputes',
            count: counts.disputes,
            href: '/admin/disputes',
            icon: <ExclamationTriangleIcon className="w-6 h-6 text-red-500" />,
            color: 'bg-red-500/10 border-red-500/20 text-red-500',
        },
    ]

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {actions.map((action) => (
                <Link
                    key={action.title}
                    href={action.href}
                    className="glass p-6 rounded-2xl border border-card-border hover:border-purple-500/50 transition-all group"
                >
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-gray-400 text-sm font-medium mb-1">{action.title}</p>
                            <h3 className="text-3xl font-bold text-white group-hover:text-purple-400 transition-colors">
                                {action.count}
                            </h3>
                        </div>
                        <div className={`p-3 rounded-xl border ${action.color}`}>
                            {action.icon}
                        </div>
                    </div>
                </Link>
            ))}
        </div>
    )
}
