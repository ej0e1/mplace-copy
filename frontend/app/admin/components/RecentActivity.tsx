import { UserGroupIcon, ShoppingBagIcon, SparklesIcon, ArchiveBoxIcon } from '@heroicons/react/24/outline'

interface ActivityItem {
    type: string
    title: string
    description: string
    date: string
    id: string
}

export default function RecentActivity({ activities }: { activities: ActivityItem[] }) {
    const getIcon = (type: string) => {
        switch (type) {
            case 'user': return <UserGroupIcon className="w-5 h-5 text-blue-400" />
            case 'order': return <ShoppingBagIcon className="w-5 h-5 text-green-400" />
            case 'seller_app': return <SparklesIcon className="w-5 h-5 text-yellow-400" />
            case 'withdrawal': return <ArchiveBoxIcon className="w-5 h-5 text-red-400" />
            default: return <UserGroupIcon className="w-5 h-5 text-gray-400" />
        }
    }

    return (
        <div className="glass rounded-2xl border border-card-border overflow-hidden h-full">
            <div className="p-6 border-b border-card-border">
                <h3 className="text-lg font-bold">Recent Activity</h3>
            </div>
            <div className="p-6 overflow-y-auto max-h-[400px] space-y-6 custom-scrollbar">
                {activities.length === 0 ? (
                    <p className="text-gray-400 text-center py-4">No recent activity.</p>
                ) : (
                    activities.map((item) => (
                        <div key={`${item.type}-${item.id}`} className="flex gap-4">
                            <div className="mt-1 p-2 bg-white/5 rounded-lg h-fit">
                                {getIcon(item.type)}
                            </div>
                            <div>
                                <p className="font-medium text-white">{item.title}</p>
                                <p className="text-sm text-gray-400">{item.description}</p>
                                <p className="text-xs text-gray-500 mt-1">
                                    {new Date(item.date).toLocaleString()}
                                </p>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    )
}
