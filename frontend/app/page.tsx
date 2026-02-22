import Navigation from '@/src/components/Navigation'
import TopAnnouncementBar from '@/src/components/TopAnnouncementBar'
import MarketplaceFiltersContainer from './MarketplaceFiltersContainer'
import ProductGrid from './ProductGrid'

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

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />
      <TopAnnouncementBar />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Category Navigation & Filters */}
        <MarketplaceFiltersContainer />

        {/* Products Grid */}
        <ProductGrid searchParams={params} />
      </div>
    </div>
  )
}
