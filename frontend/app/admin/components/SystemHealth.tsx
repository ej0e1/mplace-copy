import { CheckCircleIcon, ServerIcon, CircleStackIcon } from '@heroicons/react/24/outline'

export default function SystemHealth() {
    return (
        <div className="glass rounded-2xl border border-card-border p-6 h-full">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <ServerIcon className="w-5 h-5 text-gray-400" />
                System Health
            </h3>

            <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-card-border">
                    <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-sm font-medium text-gray-300">API Status</span>
                    </div>
                    <span className="text-sm text-green-400 bg-green-500/10 px-2 py-1 rounded">Operational</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-card-border">
                    <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        <span className="text-sm font-medium text-gray-300">Database</span>
                    </div>
                    <span className="text-sm text-green-400 bg-green-500/10 px-2 py-1 rounded">Connected</span>
                </div>

                <div className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-card-border">
                    <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        <span className="text-sm font-medium text-gray-300">Payment Gateway</span>
                    </div>
                    <span className="text-sm text-green-400 bg-green-500/10 px-2 py-1 rounded">Active</span>
                </div>
            </div>
        </div>
    )
}
