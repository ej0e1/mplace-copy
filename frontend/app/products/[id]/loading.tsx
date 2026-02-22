import Navigation from '@/src/components/Navigation'

export default function ProductDetailSkeleton() {
  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back button skeleton */}
        <div className="inline-flex items-center gap-2 text-gray-500 mb-6">
          <div className="h-5 w-5 bg-card-border/50 rounded animate-pulse" />
          <div className="h-4 w-24 bg-card-border/50 rounded animate-pulse" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Left: Image skeleton */}
          <div className="space-y-4">
            <div className="aspect-square bg-card/50 rounded-2xl animate-pulse flex items-center justify-center">
              <div className="w-24 h-24 bg-card-border/40 rounded-full animate-pulse" />
            </div>
            <div className="flex gap-2">
              <div className="h-9 w-24 bg-card-border/50 rounded-lg animate-pulse" />
              <div className="h-9 w-28 bg-card-border/50 rounded-lg animate-pulse" />
            </div>
          </div>

          {/* Right: Details skeleton */}
          <div className="space-y-6">
            {/* Title */}
            <div>
              <div className="h-9 w-3/4 bg-card-border/50 rounded-lg animate-pulse mb-4" />
              <div className="glass rounded-2xl p-6 border border-card-border">
                <div className="h-5 w-32 bg-card-border/50 rounded animate-pulse mb-3" />
                <div className="space-y-2">
                  <div className="h-4 w-full bg-card-border/40 rounded animate-pulse" />
                  <div className="h-4 w-full bg-card-border/40 rounded animate-pulse" />
                  <div className="h-4 w-2/3 bg-card-border/40 rounded animate-pulse" />
                </div>
              </div>
            </div>

            {/* Seller info */}
            <div className="glass rounded-2xl p-6 border border-card-border">
              <div className="flex items-center gap-3">
                <div className="h-5 w-5 bg-card-border/50 rounded animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 bg-card-border/50 rounded animate-pulse" />
                  <div className="flex gap-4">
                    <div className="h-3 w-16 bg-card-border/40 rounded animate-pulse" />
                    <div className="h-3 w-20 bg-card-border/40 rounded animate-pulse" />
                  </div>
                </div>
              </div>
            </div>

            {/* Price */}
            <div className="glass rounded-2xl p-6 border border-card-border">
              <div className="h-10 w-28 bg-card-border/50 rounded animate-pulse mb-4" />
              <div className="h-12 w-full bg-card-border/40 rounded-lg animate-pulse" />
            </div>

            {/* Quantity */}
            <div className="glass rounded-2xl p-6 border border-card-border">
              <div className="h-4 w-20 bg-card-border/50 rounded animate-pulse mb-3" />
              <div className="flex gap-4">
                <div className="h-12 w-32 bg-card-border/50 rounded-lg animate-pulse" />
                <div className="h-4 w-24 bg-card-border/40 rounded animate-pulse mt-2" />
              </div>
            </div>

            {/* Add to cart button */}
            <div className="h-14 w-full bg-card-border/50 rounded-xl animate-pulse" />

            {/* Delivery info */}
            <div className="flex gap-6">
              <div className="h-4 w-40 bg-card-border/40 rounded animate-pulse" />
              <div className="h-4 w-36 bg-card-border/40 rounded animate-pulse" />
            </div>
          </div>
        </div>

        {/* Bottom info cards */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass rounded-2xl p-6 border border-card-border">
              <div className="h-4 w-20 bg-card-border/50 rounded animate-pulse mb-2" />
              <div className="h-6 w-24 bg-card-border/40 rounded animate-pulse" />
            </div>
          ))}
        </div>

        {/* Reviews section */}
        <div className="mt-12">
          <div className="h-6 w-28 bg-card-border/50 rounded animate-pulse mb-6" />
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass rounded-xl p-4 border border-card-border">
                <div className="flex gap-3 mb-3">
                  <div className="h-10 w-10 bg-card-border/50 rounded-full animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 bg-card-border/50 rounded animate-pulse" />
                    <div className="h-3 w-20 bg-card-border/40 rounded animate-pulse" />
                  </div>
                </div>
                <div className="h-4 w-full bg-card-border/40 rounded animate-pulse" />
                <div className="h-4 w-3/4 bg-card-border/40 rounded animate-pulse mt-2" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
