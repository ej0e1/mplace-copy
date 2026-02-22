'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

interface Category {
    id: string
    name: string
    slug: string
}

interface MarketplaceFiltersProps {
    categories: Category[]
    productCount: number
}

const ALL_CATEGORY = { name: 'All', slug: 'all' }

export default function MarketplaceFilters({ categories, productCount }: MarketplaceFiltersProps) {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    const selectedCategory = searchParams.get('category') || 'all'
    const sort = searchParams.get('sort') || 'price_low'
    const search = searchParams.get('search') || ''

    if (!mounted) {
        return <div className="mb-6 h-10 w-full bg-card/50 animate-pulse rounded-xl" />
    }

    const updateParams = (newParams: Record<string, string>) => {
        const params = new URLSearchParams(searchParams.toString())
        Object.entries(newParams).forEach(([key, value]) => {
            if (value) {
                params.set(key, value)
            } else {
                params.delete(key)
            }
        })
        router.push(`/?${params.toString()}`, { scroll: false })
    }

    const displayCategories = [ALL_CATEGORY, ...categories]

    return (
        <div className="mb-6 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 overflow-x-auto scrollbar-hide rounded-xl border border-card-border/60 bg-card/80 px-2 py-1.5 shadow-sm backdrop-blur">
                    {displayCategories.map((c) => (
                        <button
                            key={c.slug}
                            onClick={() => updateParams({ category: c.slug === 'all' ? '' : c.slug })}
                            className={`rounded-md px-2.5 py-1 text-xs font-normal transition-all duration-150 whitespace-nowrap ${selectedCategory === c.slug
                                ? 'bg-card-border/60 text-white shadow-sm'
                                : 'text-gray-400 hover:text-gray-200 hover:bg-white/3'
                                }`}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-4">
                    <span className="text-sm text-gray-500">{productCount} products</span>
                    <select
                        value={sort}
                        onChange={(e) => updateParams({ sort: e.target.value })}
                        className="px-3 py-2 text-sm bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan text-white cursor-pointer"
                    >
                        <option value="price_low">Price: Low to High</option>
                        <option value="price_high">Price: High to Low</option>
                    </select>
                </div>
            </div>
        </div>
    )
}
