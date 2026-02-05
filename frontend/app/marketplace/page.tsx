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
import { formatCurrency, getCurrencySymbol } from '@/src/lib/currency'
import { convertCurrency } from '@/src/lib/exchangeRates'
import Navigation from '@/src/components/Navigation'
import { useCategoryStore } from '@/src/store/category'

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
    preferredCurrency?: string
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
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('popular')
  const [loading, setLoading] = useState(true)
  const [convertedPrices, setConvertedPrices] = useState<{ [key: string]: number }>({})
  const { addItem } = useCartStore()
  const { openDrawer } = useCartDrawer()
  const { user } = useAuthStore()
  const { currency: buyerCurrency } = useCurrencyStore()

  useEffect(() => {
    fetchCategories()
    // NOTE: fetchProducts() is handled by the useEffect watching [selectedCategory, search, sort]
  }, [fetchCategories])

  useEffect(() => {
    if (products.length > 0 && buyerCurrency) {
      convertProductPrices()
    }
  }, [products, buyerCurrency])

  const convertProductPrices = async () => {
    const conversions: { [key: string]: number } = {}

    const conversionsToMake = products
      .filter(p => {
        const sellerCurrency = p.seller?.preferredCurrency || 'USD'
        return sellerCurrency !== buyerCurrency
      })
      .map(p => ({
        productId: p.id,
        amount: Number(p.price),
        from: p.seller?.preferredCurrency || 'USD',
        to: buyerCurrency,
      }))

    products.forEach(product => {
      const sellerCurrency = product.seller?.preferredCurrency || 'USD'
      if (sellerCurrency === buyerCurrency) {
        conversions[product.id] = Number(product.price)
      }
    })

    if (conversionsToMake.length > 0) {
      try {
        const { convertCurrencies } = await import('@/src/lib/exchangeRates')
        const convertedAmounts = await convertCurrencies(
          conversionsToMake.map(c => ({ amount: c.amount, from: c.from, to: c.to }))
        )

        conversionsToMake.forEach((conv, index) => {
          conversions[conv.productId] = convertedAmounts[index]
        })
      } catch (error) {
        console.error('Failed to convert prices:', error)
        conversionsToMake.forEach(conv => {
          conversions[conv.productId] = conv.amount
        })
      }
    }

    setConvertedPrices(conversions)
  }

  useEffect(() => {
    fetchProducts()
  }, [selectedCategory, search, sort])



  const fetchProducts = async () => {
    setLoading(true)
    try {
      const params: any = { sort }
      if (selectedCategory && selectedCategory !== 'all') {
        params.category = selectedCategory
      }
      if (search) {
        params.search = search
      }

      const res = await api.get('/products', { params })
      setProducts(res.data)
    } catch (error) {
      console.error('Failed to fetch products:', error)
    } finally {
      setLoading(false)
    }
  }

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
        sellerCurrency: product.seller?.preferredCurrency || 'MYR',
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
  const [showAnnouncement, setShowAnnouncement] = useState(true)
  const announcementMessage = 'Referral system is live! Earn 50% lifetime share!'

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Announcement + Category Navigation */}
        <div className="mb-6 flex flex-col gap-3">
          {showAnnouncement && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-card-border bg-card/80 px-3 py-2 text-sm text-gray-300">
              <div className="flex items-center gap-2">
                <GiftIcon className="w-4 h-4 text-gray-400" />
                <span className="font-medium">{announcementMessage}</span>
              </div>
              <button
                onClick={() => setShowAnnouncement(false)}
                className="text-xs text-gray-400 hover:text-gray-200 transition-colors"
                aria-label="Dismiss announcement"
              >
                Dismiss
              </button>
            </div>
          )}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="inline-flex items-center gap-0.5 overflow-x-auto scrollbar-hide rounded-full border border-card-border bg-card px-2 py-1.5">
            {displayCategories.map((c: any) => (
              <button
                key={c.slug}
                onClick={() => setSelectedCategory(c.slug)}
                className={`relative rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-150 whitespace-nowrap ${selectedCategory === c.slug
                  ? 'text-white after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-[2px] after:w-6 after:rounded-full after:bg-teal-300/80 after:opacity-100'
                  : 'text-gray-400 hover:text-white hover:bg-white/5 after:absolute after:bottom-1 after:left-1/2 after:-translate-x-1/2 after:h-[1px] after:w-4 after:rounded-full after:bg-teal-300/50 after:opacity-0 hover:after:opacity-60 after:transition-opacity after:duration-150'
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
                onChange={(e) => setSort(e.target.value)}
                className="px-3 py-2 text-sm bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan text-white"
              >
                <option value="popular">Popular</option>
                <option value="price_low">Price: Low to High</option>
                <option value="price_high">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <div className="relative max-w-md">
            <MagnifyingGlassIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500"
            />
          </div>
        </div>

        {/* Products Grid */}
        {loading ? (
          <div className="text-center py-12 text-gray-400">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 text-gray-400">No products found</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
                      {convertedPrices[product.id] !== undefined ? (
                        <>
                          <span className="text-base font-bold text-accent-cyan">
                            {formatCurrency(convertedPrices[product.id], buyerCurrency)}
                          </span>
                          {product.seller?.preferredCurrency &&
                            product.seller.preferredCurrency !== buyerCurrency && (
                              <span className="text-xs text-gray-500">
                                {formatCurrency(Number(product.price), product.seller.preferredCurrency)}
                              </span>
                            )}
                        </>
                      ) : (
                        <span className="text-base font-bold text-accent-cyan">
                          {formatCurrency(Number(product.price), product.seller?.preferredCurrency || 'USD')}
                        </span>
                      )}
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