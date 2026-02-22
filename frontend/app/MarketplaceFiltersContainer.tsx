import { getApiBaseUrl } from '@/src/lib/seo'
import MarketplaceFilters from './MarketplaceFilters'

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

export default async function MarketplaceFiltersContainer({ productCount }: { productCount: number }) {
    const categories = await getCategories()
    return <MarketplaceFilters categories={categories} productCount={productCount} />
}
