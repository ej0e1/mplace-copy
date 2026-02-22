export default function CategorySkeleton() {
    return (
        <div className="mb-6 animate-pulse">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-xl border border-card-border/30 bg-card/40 px-2 py-1.5 backdrop-blur">
                    {[1, 2, 3, 4, 5].map(i => (
                        <div key={i} className="h-6 w-16 bg-white/5 rounded-md"></div>
                    ))}
                </div>
                <div className="flex items-center gap-4">
                    <div className="h-4 w-20 bg-white/5 rounded"></div>
                    <div className="h-9 w-32 bg-white/5 rounded-lg border border-card-border/30"></div>
                </div>
            </div>
        </div>
    )
}
