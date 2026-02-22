export default function ProductSkeleton() {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4 animate-pulse">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                <div key={i} className="glass-hover rounded-xl overflow-hidden h-[160px] flex flex-col p-3 border border-card-border/30 bg-card/40">
                    <div className="flex items-start gap-3">
                        <div className="h-9 w-9 bg-white/5 rounded-md shrink-0"></div>
                        <div className="flex-1 space-y-2 min-w-0">
                            <div className="h-4 bg-white/5 rounded w-3/4"></div>
                            <div className="h-4 bg-white/5 rounded w-1/2"></div>
                        </div>
                        <div className="h-6 w-16 bg-white/5 rounded shrink-0"></div>
                    </div>
                    <div className="mt-2 h-6 w-20 bg-white/5 rounded"></div>
                    <div className="mt-auto pt-2 flex justify-between items-center border-t border-card-border/30">
                        <div className="h-4 w-24 bg-white/5 rounded"></div>
                        <div className="h-8 w-24 bg-white/5 rounded-lg"></div>
                    </div>
                </div>
            ))}
        </div>
    )
}
