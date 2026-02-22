import Navigation from '@/src/components/Navigation'
import TopAnnouncementBar from '@/src/components/TopAnnouncementBar'
import MarketplaceFilters from './MarketplaceFilters'
import ProductGrid from './ProductGrid'
import { getApiBaseUrl } from '@/src/lib/seo'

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
        <MarketplaceFilters
          categories={categories}
          productCount={products.length}
        />

        {/* Products Grid */}
        <ProductGrid products={products} />
      </div>
    </div>
  )
}
