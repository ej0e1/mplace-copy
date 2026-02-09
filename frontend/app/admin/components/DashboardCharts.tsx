import { useCurrencyStore } from '@/src/store/currency'

interface ChartData {
    date: string
    revenue: number
    orders: number
}

export default function DashboardCharts({ data }: { data: ChartData[] }) {
    const { getAdminSymbol, convertPrice } = useCurrencyStore()
    const symbol = getAdminSymbol()

    // Explicitly treat values as numbers and calculate max with a buffer for better scaling
    const maxRevenue = Math.max(...data.map((d) => Number(d.revenue) || 0), 0) * 1.15 || 10
    const maxOrders = Math.max(...data.map((d) => Number(d.orders) || 0), 0) * 1.15 || 5

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Revenue Chart */}
            <div className="glass p-6 rounded-2xl border border-card-border">
                <h3 className="text-lg font-bold mb-4">Revenue (Last 7 Days)</h3>
                <div className="h-48 flex items-end justify-between gap-2 border-b border-white/10 pb-2">
                    {data.map((item, i) => {
                        const val = Number(item.revenue) || 0
                        const height = (val / maxRevenue) * 100
                        return (
                            <div key={i} className="flex-1 flex flex-col items-center gap-2 group relative h-full justify-end">
                                <div
                                    className="w-full bg-purple-600/50 hover:bg-purple-500 transition-all rounded-t-sm relative"
                                    style={{ height: `${height}%`, minHeight: val > 0 ? '4px' : '0px' }}
                                >
                                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-gray-700 z-10">
                                        {symbol}{convertPrice(val)}
                                    </div>
                                </div>
                                <div className="absolute -bottom-6 flex flex-col items-center">
                                    <span className="text-[10px] text-gray-500 uppercase tracking-tighter">{item.date}</span>
                                </div>
                            </div>
                        )
                    })}
                </div>
                <div className="h-6" /> {/* Spacer for labels */}
            </div>

            {/* Orders Chart */}
            <div className="glass p-6 rounded-2xl border border-card-border">
                <h3 className="text-lg font-bold mb-4">Orders (Last 7 Days)</h3>
                <div className="h-48 flex items-end justify-between gap-2 border-b border-white/10 pb-2">
                    {data.map((item, i) => {
                        const val = Number(item.orders) || 0
                        const height = (val / maxOrders) * 100
                        return (
                            <div key={i} className="flex-1 flex flex-col items-center gap-2 group relative h-full justify-end">
                                <div
                                    className="w-full bg-blue-500/50 hover:bg-blue-400 transition-all rounded-t-sm relative"
                                    style={{ height: `${height}%`, minHeight: val > 0 ? '4px' : '0px' }}
                                >
                                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-gray-700 z-10">
                                        {val} orders
                                    </div>
                                </div>
                                <div className="absolute -bottom-6 flex flex-col items-center">
                                    <span className="text-[10px] text-gray-500 uppercase tracking-tighter">{item.date}</span>
                                </div>
                            </div>
                        )
                    })}
                </div>
                <div className="h-6" /> {/* Spacer for labels */}
            </div>
        </div>
    )
}
