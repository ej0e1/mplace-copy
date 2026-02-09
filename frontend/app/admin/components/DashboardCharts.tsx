import { useCurrencyStore } from '@/src/store/currency'

interface ChartData {
    date: string
    revenue: number
    orders: number
}

export default function DashboardCharts({ data }: { data: ChartData[] }) {
    const { getAdminSymbol, convertPrice } = useCurrencyStore()
    const symbol = getAdminSymbol()

    const maxRevenue = Math.max(...data.map((d) => d.revenue), 1) // Prevent div by zero
    const maxOrders = Math.max(...data.map((d) => d.orders), 1)

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Revenue Chart */}
            <div className="glass p-6 rounded-2xl border border-card-border">
                <h3 className="text-lg font-bold mb-4">Revenue (Last 7 Days)</h3>
                <div className="h-48 flex items-end justify-between gap-2">
                    {data.map((item, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2 group relative">
                            <div
                                className="w-full bg-purple-600/50 hover:bg-purple-500 transition-all rounded-t-lg relative"
                                style={{ height: `${(item.revenue / maxRevenue) * 100}%`, minHeight: '4px' }}
                            >
                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-gray-700 z-10">
                                    {symbol}{convertPrice(item.revenue)}
                                </div>
                            </div>
                            <span className="text-xs text-gray-400">{item.date}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Orders Chart */}
            <div className="glass p-6 rounded-2xl border border-card-border">
                <h3 className="text-lg font-bold mb-4">Orders (Last 7 Days)</h3>
                <div className="h-48 flex items-end justify-between gap-2">
                    {data.map((item, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2 group relative">
                            <div
                                className="w-full bg-blue-500/50 hover:bg-blue-400 transition-all rounded-t-lg relative"
                                style={{ height: `${(item.orders / maxOrders) * 100}%`, minHeight: '4px' }}
                            >
                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-gray-700 z-10">
                                    {item.orders} orders
                                </div>
                            </div>
                            <span className="text-xs text-gray-400">{item.date}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
