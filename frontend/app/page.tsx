'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { MagnifyingGlassIcon, ShoppingBagIcon, EyeIcon, StarIcon, GiftIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useCategoryStore } from '@/src/store/category'

import { useSearchStore } from '@/src/store/search'

interface Product {
  id: string
  title: string
  description?: string
  price: number
  stock: number
  imageUrl?: string
  region?: string
  category: {
    id: string
    name: string
    slug: string
  }
  seller: {
    id: string
    firstName: string
    lastName: string
    isAdmin?: boolean
  }
}

interface Category {
  id: string
  name: string
  slug: string
}

// "All" category is always available
const ALL_CATEGORY = { name: 'All', slug: 'all' }

export default function MarketplacePage() {
  const router = useRouter()
  const [products, setProducts] = useState<Product[]>([])
  const { categories, fetchCategories } = useCategoryStore()
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const { search } = useSearchStore()
  const [sort, setSort] = useState('popular')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refetchKey, setRefetchKey] = useState(0) // Increment to trigger refetch
  const { addItem } = useCartStore()
  const { openDrawer } = useCartDrawer()
  const { user } = useAuthStore()
  const { convertPrice } = useCurrencyStore()

  // Fetch categories on mount
  useEffect(() => {
    fetchCategories()
  }, [fetchCategories])

  // Single source of truth for product fetching
  // Uses AbortController to properly cancel stale requests
  useEffect(() => {
    const controller = new AbortController()
    let isCancelled = false

    console.log(`[Homepage] Fetch triggered: category=${selectedCategory}, search=${search}, sort=${sort}`)

    // Immediately show loading and clear error for fresh fetch
    setLoading(true)
    setError(null)

    const fetchProducts = async () => {
      try {
        const params: Record<string, string> = { sort }
        if (selectedCategory && selectedCategory !== 'all') {
          params.category = selectedCategory
        }
        if (search) {
          params.search = search
        }

        console.log(`[Homepage] API call starting`)
        const res = await api.get('/products', {
          params,
          signal: controller.signal
        })

        // Only update state if not cancelled
        if (!isCancelled) {
          console.log(`[Homepage] API success: ${res.data.length} products`)
          setProducts(res.data)
          setError(null)
          setLoading(false)
        }
      } catch (err: any) {
        // Ignore abort errors - they're expected during cleanup
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') {
          console.log(`[Homepage] Request cancelled (cleanup)`)
          return
        }
        // Detailed error logging for debugging
        console.error(`[Homepage] API error details:`, {
          message: err?.message,
          code: err?.code,
          status: err?.response?.status,
          statusText: err?.response?.statusText,
          responseData: err?.response?.data,
          name: err?.name
        })
        // Only update state if not cancelled
        if (!isCancelled) {
          setError('Failed to load products. Please try again.')
          setLoading(false)
        }
      }
    }

    fetchProducts()

    // Cleanup: cancel pending request and mark as stale
    return () => {
      console.log(`[Homepage] Cleanup: cancelling pending request`)
      isCancelled = true
      controller.abort()
    }
  }, [selectedCategory, search, sort, refetchKey])

  const handleAddToCart = (product: Product) => {
    addItem({
      productId: product.id,
      quantity: 1,
      product: {
        id: product.id,
        title: product.title,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
      },
    })
    openDrawer()
  }

  const getCategoryDisplayName = (slug: string) => {
    if (slug === 'all') return 'All'
    const category = categories.find(c => c.slug === slug)
    return category ? category.name : slug
  }

  const displayCategories = [ALL_CATEGORY, ...categories]
  const isLowStock = (stock: number) => stock > 0 && stock < 10
  const [showAnnouncement] = useState(true)
  const announcementMessage = 'Referral system is live! Earn 50% lifetime share!'

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      {showAnnouncement && (
        <div className="w-full bg-card/40 backdrop-blur-md relative border-t-0">
          <div className="flex items-center justify-center gap-3 py-5 text-sm text-gray-300">
            <GiftIcon className="w-4 h-4 text-gray-400" />
            <span className="font-medium tracking-wide">{announcementMessage}</span>
          </div>

          {/* Bottom Separator: Content width double-layer divider */}
          <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
            <div className="flex flex-col">
              <div className="h-[1px] w-full bg-white/[0.08]" />
              <div className="h-[1px] w-full bg-black/60" />
            </div>
          </div>
        </div>
      )}

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Category Navigation */}
        <div className="mb-6 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 overflow-x-auto scrollbar-hide rounded-xl border border-card-border/60 bg-card/80 px-2 py-1.5 shadow-sm backdrop-blur">
              {displayCategories.map((c: any) => (
                <button
                  key={c.slug}
                  onClick={() => {
                    setSelectedCategory(c.slug)
                    setLoading(true) // Immediate visual feedback
                    setError(null)
                  }}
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
              <span className="text-sm text-gray-500">{products.length} products</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value)
                  setLoading(true) // Immediate visual feedback
                  setError(null)
                }}
                className="px-3 py-2 text-sm bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan text-white"
              >
                <option value="popular">Popular</option>
                <option value="price_low">Price: Low to High</option>
                <option value="price_high">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4 animate-pulse">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
              <div key={i} className="glass-hover rounded-xl overflow-hidden h-[160px] flex flex-col p-3">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 bg-white/5 rounded-md"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-white/5 rounded w-3/4"></div>
                    <div className="h-4 bg-white/5 rounded w-1/2"></div>
                  </div>
                  <div className="h-6 w-16 bg-white/5 rounded"></div>
                </div>
                <div className="mt-2 h-6 w-20 bg-white/5 rounded"></div>
                <div className="mt-auto pt-2 flex justify-between items-center">
                  <div className="h-4 w-24 bg-white/5 rounded"></div>
                  <div className="h-8 w-24 bg-white/5 rounded-lg"></div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-12 text-gray-400">
            <p className="mb-3">{error}</p>
            <button
              onClick={() => setRefetchKey(k => k + 1)}
              className="px-4 py-2 rounded-lg bg-accent-cyan text-black font-semibold"
            >
              Retry
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No products found</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-4">
            {products.map((product) => (
              <div
                key={product.id}
                onClick={() => router.push(`/products/${product.id}`)}
                className="glass-hover rounded-xl overflow-hidden group cursor-pointer relative flex h-[160px] flex-col"
              >
                <div className="flex h-full flex-col p-3">
                  {/* Top Row: Image + Title + Price */}
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-gray-900 to-gray-800">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <ShoppingBagIcon className="w-5 h-5 text-gray-600" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-sm line-clamp-2 text-white leading-tight group-hover:text-accent-cyan transition-colors">
                        {product.title}
                      </h3>
                    </div>
                    <div className="shrink-0 flex flex-col items-end">
                      <div className="shrink-0 flex flex-col items-end">
                        <span className="text-base font-bold text-accent-cyan">
                          {convertPrice(Number(product.price))}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Category */}
                  <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-xs text-gray-400 font-medium px-2 py-1 bg-card-border/50 rounded">
                      {getCategoryDisplayName(product.category.slug)}
                    </span>
                  </div>

                  {/* Seller and Rating */}
                  <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                    <span>
                      by{' '}
                      <Link
                        href={`/sellers/${product.seller.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className={`transition-colors ${product.seller.isAdmin
                          ? 'text-amber-400 font-semibold drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]'
                          : 'hover:text-accent-cyan'
                          }`}
                      >
                        {product.seller.firstName} {product.seller.lastName}
                      </Link>
                    </span>
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <StarIcon className="w-4 h-4 text-accent-yellow fill-accent-yellow" />
                      <span>0.0</span>
                    </div>
                  </div>

                  {/* Bottom Row: Stock + Add Button */}
                  <div className="mt-auto flex items-center justify-between text-xs pt-2 border-t border-card-border">
                    <div className={`flex items-center gap-1.5 font-medium ${isLowStock(product.stock) ? 'text-accent-yellow' : 'text-gray-400'}`}>
                      <EyeIcon className="w-4 h-4" />
                      <span>{product.stock} in stock</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleAddToCart(product)
                      }}
                      disabled={product.stock === 0 || !user}
                      className="bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed text-black font-semibold py-2 px-3 rounded-lg transition-all text-xs flex items-center justify-center gap-2"
                    >
                      <ShoppingBagIcon className="w-4 h-4" />
                      {product.stock === 0
                        ? 'Out of Stock'
                        : !user
                          ? 'Login to Buy'
                          : 'Add to Cart'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
