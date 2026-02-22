import { Suspense } from 'react'
import Navigation from '@/src/components/Navigation'
import TopAnnouncementBar from '@/src/components/TopAnnouncementBar'
import { getApiBaseUrl } from '@/src/lib/seo'
import MarketplaceFilters from './MarketplaceFilters'
import ProductGrid from './ProductGrid'
import ProductSkeleton from './ProductSkeleton'

async function getCategories() {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/categories`, {
      next: { revalidate: 600 } // Categories don't change often
    })
    if (!res.ok) return []
    return res.json()
  } catch (error) {
    console.error('Failed to fetch categories on server:', error)
    return []
  }
}

// We can also fetch the total count here if we want to show it in the filters
// but for now let's keep it simple and focus on the streaming grid.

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

  // Fetch categories in parallel with the page render
  const categoriesPromise = getCategories()

  // Note: We don't 'await' products here. We let ProductGrid do it inside Suspense.
  const categories = await categoriesPromise

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />
      <TopAnnouncementBar />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Category Navigation & Filters */}
        <MarketplaceFilters
          categories={categories}
          productCount={0} // We can update this later or leave as 0 if count isn't critical for initial render
        />

        {/* Products Grid - Streamed */}
        <Suspense key={JSON.stringify(params)} fallback={<ProductSkeleton />}>
          <ProductGrid searchParams={params} />
        </Suspense>
      </div>
    </div>
  )
}
