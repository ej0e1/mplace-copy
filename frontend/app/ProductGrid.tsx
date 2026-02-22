import { getApiBaseUrl } from '@/src/lib/seo'
import ProductCard from './ProductCard'

async function getProducts(params: Record<string, string>) {
    const query = new URLSearchParams(params).toString()
    try {
        const res = await fetch(`${getApiBaseUrl()}/api/products?${query}`, {
            cache: 'no-store', // Keep it fresh for marketplace browsing
        })
        if (!res.ok) return []
        return res.json()
    } catch (error) {
        console.error('Failed to fetch products on server:', error)
        return []
    }
}

export default async function ProductGrid({ searchParams }: { searchParams: Record<string, string> }) {
    const products = await getProducts(searchParams)

    if (products.length === 0) {
        return <div className="text-center py-12 text-gray-400">No products found</div>
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4">
            {products.map((product: any) => (
                <ProductCard key={product.id} product={product} />
            ))}
        </div>
    )
}
