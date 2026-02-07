import { Skeleton } from '@/src/components/Skeleton'

export function AdminStatsSkeleton() {
    return (
        <div className="min-h-screen bg-background relative z-10">
            <div className="h-16 w-full border-b border-white/10 bg-background/80 backdrop-blur-md fixed top-0 z-50" />

            <div className="container mx-auto px-4 sm:px-6 py-8 mt-16 max-w-7xl animate-pulse">
                {/* Skeleton Header */}
                <div className="flex justify-between items-center mb-8 h-16">
                    <Skeleton className="h-10 w-64" /> {/* Title */}
                </div>

                {/* Skeleton Tabs */}
                <div className="flex gap-2 mb-8 overflow-x-auto">
                    {[...Array(8)].map((_, i) => (
                        <Skeleton key={i} className="h-10 w-28 rounded-lg flex-shrink-0" />
                    ))}
                </div>

                {/* Skeleton Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6 mb-8">
                    {[...Array(5)].map((_, i) => (
                        <div key={i} className="h-32 bg-card/30 rounded-2xl border border-white/5 p-6 flex flex-col justify-between">
                            <div className="flex justify-between mb-4">
                                <Skeleton className="h-14 w-14 rounded-xl" />
                            </div>
                            <div>
                                <Skeleton className="h-3 w-20 mb-2" />
                                <Skeleton className="h-8 w-24" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}
