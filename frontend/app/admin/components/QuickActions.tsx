import Link from 'next/link'
import { CreditCardIcon, UserPlusIcon, Cog6ToothIcon, ArrowPathIcon } from '@heroicons/react/24/outline'

export default function QuickActions() {
    const actions = [
        {
            title: 'Payment Gateways',
            href: '/admin/payment-gateways',
            icon: <CreditCardIcon className="w-5 h-5 text-purple-400" />,
            color: 'hover:bg-purple-500/10 hover:border-purple-500/30',
        },
        {
            title: 'Review Sellers',
            href: '/admin/seller-apps',
            icon: <UserPlusIcon className="w-5 h-5 text-blue-400" />,
            color: 'hover:bg-blue-500/10 hover:border-blue-500/30',
        },
        {
            title: 'Platform Config',
            href: '/admin/config',
            icon: <Cog6ToothIcon className="w-5 h-5 text-gray-400" />,
            color: 'hover:bg-white/10 hover:border-white/20',
        },
        {
            title: 'View Transactions',
            href: '/admin/transactions',
            icon: <ArrowPathIcon className="w-5 h-5 text-green-400" />,
            color: 'hover:bg-green-500/10 hover:border-green-500/30',
        }
    ]

    return (
        <div className="glass rounded-2xl border border-card-border p-6">
            <h3 className="text-lg font-bold mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-4">
                {actions.map((action) => (
                    <Link
                        key={action.title}
                        href={action.href}
                        className={`flex flex-col items-center justify-center p-4 rounded-xl bg-white/5 border border-card-border transition-all ${action.color} group`}
                    >
                        <div className="mb-2 text-gray-400 group-hover:text-white transition-colors">
                            {action.icon}
                        </div>
                        <span className="text-sm font-medium text-gray-300 group-hover:text-white text-center">
                            {action.title}
                        </span>
                    </Link>
                ))}
            </div>
        </div>
    )
}
