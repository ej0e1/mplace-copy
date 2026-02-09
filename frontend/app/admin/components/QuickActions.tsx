import Link from 'next/link'
import { PlusCircleIcon, UserPlusIcon, Cog6ToothIcon, ArrowPathIcon } from '@heroicons/react/24/outline'

export default function QuickActions() {
    const actions = [
        {
            title: 'Add New Product',
            href: '/admin/products',
            icon: <PlusCircleIcon className="w-5 h-5" />,
            color: 'hover:bg-purple-600',
        },
        {
            title: 'Review Sellers',
            href: '/admin/seller-apps',
            icon: <UserPlusIcon className="w-5 h-5" />,
            color: 'hover:bg-blue-600',
        },
        {
            title: 'Platform Config',
            href: '/admin/config',
            icon: <Cog6ToothIcon className="w-5 h-5" />,
            color: 'hover:bg-gray-600',
        },
        {
            title: 'View Transactions',
            href: '/admin/transactions',
            icon: <ArrowPathIcon className="w-5 h-5" />,
            color: 'hover:bg-green-600',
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
