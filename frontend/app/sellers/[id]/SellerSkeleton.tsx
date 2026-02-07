import { Skeleton } from '@/src/components/Skeleton'

export function SellerSkeleton() {
    return (
        <div className="min-h-screen bg-background text-white relative z-10">
            {/* Navbar Placeholder */}
            <div className="h-16 w-full border-b border-white/10 bg-background/80 backdrop-blur-md fixed top-0 z-50" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 mt-16">
                {/* Back Button Skeleton */}
                <Skeleton className="h-6 w-32 mb-6" />

                {/* Seller Header Card Skeleton */}
                <div className="bg-card rounded-2xl border border-card-border p-6 lg:p-8 mb-8">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                        {/* Left Side - Seller Info */}
                        <div className="flex-1">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                                <Skeleton className="h-8 w-64" /> {/* Name */}
                                <div className="flex flex-col gap-2">
                                    <div className="flex gap-2">
                                        <Skeleton className="h-8 w-40 rounded-lg" /> {/* Badge */}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <Skeleton className="h-5 w-24" /> {/* Region */}
                                <Skeleton className="h-5 w-32" /> {/* Member since */}
                            </div>
                        </div>

                        {/* Right Side - Stats */}
                        <div className="flex flex-wrap gap-6 lg:gap-10">
                            {/* Rating */}
                            <div className="flex flex-col items-center lg:items-end gap-2">
                                <Skeleton className="h-8 w-16" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                            {/* Sales */}
                            <div className="flex flex-col items-center lg:items-end gap-2">
                                <Skeleton className="h-8 w-12" />
                                <Skeleton className="h-4 w-20" />
                            </div>
                            {/* Response */}
                            <div className="flex flex-col items-center lg:items-end gap-2">
                                <Skeleton className="h-8 w-16" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content Grid Skeleton */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Listings Column */}
                    <div className="lg:col-span-3">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <Skeleton className="h-8 w-32" /> {/* Title */}
                                <Skeleton className="h-5 w-40" /> {/* Count */}
                            </div>
                            <Skeleton className="h-10 w-48 rounded-lg" /> {/* Sort Select */}
                        </div>

                        {/* Products Grid Skeleton */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {[...Array(6)].map((_, i) => (
                                <div
                                    key={i}
                                    className="bg-card/50 border border-card-border rounded-xl p-4"
                                >
                                    <div className="flex gap-4">
                                        <Skeleton className="w-24 h-24 rounded-lg shrink-0" /> {/* Image */}
                                        <div className="flex-1 min-w-0">
                                            <Skeleton className="h-6 w-3/4 mb-2" /> {/* Title */}
                                            <div className="flex gap-2 mb-3">
                                                <Skeleton className="h-5 w-16" /> {/* Category */}
                                                <Skeleton className="h-5 w-16" /> {/* Region */}
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <Skeleton className="h-7 w-20" /> {/* Price */}
                                                <Skeleton className="h-9 w-24 rounded-lg" /> {/* Button */}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-card-border/50">
                                        <Skeleton className="h-4 w-16" /> {/* Rating */}
                                        <Skeleton className="h-4 w-20" /> {/* Stock */}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
