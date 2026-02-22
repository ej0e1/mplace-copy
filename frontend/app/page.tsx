import Navigation from '@/src/components/Navigation'
import TopAnnouncementBar from '@/src/components/TopAnnouncementBar'
import MarketplaceFilters from './MarketplaceFilters'
import ProductGrid from './ProductGrid'
import { getApiBaseUrl } from '@/src/lib/seo'
import { Suspense } from 'react'

function MarketplaceFiltersSkeleton() {
  return (
    <div className="mb-6 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 overflow-x-auto scrollbar-hide rounded-xl border border-card-border/60 bg-card/80 px-2 py-1.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-6 w-16 bg-card-border/40 animate-pulse rounded-md" />
          ))}
        </div>
        <div className="flex items-center gap-4">
          <div className="h-4 w-16 bg-card-border/40 animate-pulse rounded" />
          <div className="h-9 w-28 bg-card-border/40 animate-pulse rounded-lg" />
        </div>
      </div>
    </div>
  )
}

async function getProducts(params: Record<string, string>) {
  const query = new URLSearchParams(params).toString()
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/products?${query}`, {
      cache: 'no-store',
    })
    if (!res.ok) return []
    return res.json()
  } catch (error) {
    console.error('Failed to fetch products on server:', error)
    return []
  }
}

async function getCategories() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/categories`, {
      next: { revalidate: 600 }
    })
    if (!res.ok) return []
    return res.json()
  } catch (error) {
    console.error('Failed to fetch categories on server:', error)
    return []
  }
}

export default async function MarketplacePage({
  searchParams
}: {
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  // Normalize search params for the API
  const params: Record<string, string> = {
    sort: typeof searchParams.sort === 'string' ? searchParams.sort : 'price_low',
    category: typeof searchParams.category === 'string' ? searchParams.category : '',
    search: typeof searchParams.search === 'string' ? searchParams.search : '',
  }

  // Fetch products and categories in parallel to minimize TTFB
  const [products, categories] = await Promise.all([
    getProducts(params),
    getCategories()
  ])

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />
      <TopAnnouncementBar />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Category Navigation & Filters */}
        <Suspense fallback={<MarketplaceFiltersSkeleton />}>
          <MarketplaceFilters
            categories={categories}
            productCount={products.length}
            initialCategory={params.category || 'all'}
            initialSort={params.sort}
            initialSearch={params.search}
          />
        </Suspense>

        {/* Products Grid */}
        <ProductGrid products={products} />
      </div>
    </div>
  )
}
