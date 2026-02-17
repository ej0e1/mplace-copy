'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import {
  StarIcon,
  ShieldCheckIcon,
  BuildingStorefrontIcon,
  ClockIcon,
  EyeIcon,
  ShoppingCartIcon,
  ShoppingBagIcon,
  CheckBadgeIcon,
  TruckIcon,
} from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import { useSnackbar } from '@/src/components/Snackbar'
import { SellerSkeleton } from './SellerSkeleton'

interface Product {
  id: string
  slug?: string
  title: string
  description?: string
  price: number
  stock: number
  averageRating?: number
  totalReviews?: number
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

interface SellerProfile {
  id: string
  firstName: string
  lastName: string
  memberSince: string
  totalSales: number
  averageRating: number
  reviewCount: number
  isAdmin?: boolean
}

interface SellerReview {
  id: string
  productId: string
  productTitle: string
  rating: number
  reviewText?: string | null
  createdAt: string
  buyerName: string
  verifiedPurchase: boolean
}

export default function SellerProfilePage() {
  const snackbar = useSnackbar()
  const params = useParams()
  const { user } = useAuthStore()
  const { addItem } = useCartStore()
  const { openDrawer } = useCartDrawer()
  const { convertPrice } = useCurrencyStore()
  const [seller, setSeller] = useState<SellerProfile | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState('newest')
  const [reviews, setReviews] = useState<SellerReview[]>([])
  const [reviewsPage, setReviewsPage] = useState(1)
  const [reviewsHasMore, setReviewsHasMore] = useState(false)
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const reviewsSectionRef = useRef<HTMLDivElement | null>(null)
  const isLowStock = (stock: number) => stock > 0 && stock < 10

  useEffect(() => {
    if (params.id) {
      fetchSellerProfile()
      fetchSellerReviews(1, false)
    }
  }, [params.id])

  const fetchSellerProfile = async () => {
    setLoading(true)
    try {
      const res = await api.get(`/seller/profile/${params.id}`)
      setSeller(res.data.seller)
      setProducts(res.data.products)
      setError(null)
    } catch (error) {
      console.error('Failed to fetch seller profile:', error)
      setError('Failed to load seller profile. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const fetchSellerReviews = async (page: number, append: boolean) => {
    if (!params.id) return
    setReviewsLoading(true)
    try {
      const res = await api.get(`/seller/profile/${params.id}/reviews`, {
        params: { page, limit: 5 },
      })
      const incoming = (res.data?.reviews || []) as SellerReview[]
      const hasMore = Boolean(res.data?.pagination?.hasMore)

      setReviews((prev) => (append ? [...prev, ...incoming] : incoming))
      setReviewsPage(page)
      setReviewsHasMore(hasMore)
    } catch (error) {
      console.error('Failed to fetch seller reviews:', error)
      if (!append) {
        setReviews([])
      }
    } finally {
      setReviewsLoading(false)
    }
  }

  const handleScrollToReviews = () => {
    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const formatRelativeDate = (dateString: string) => {
    const date = new Date(dateString)
    const diffMs = Date.now() - date.getTime()
    const dayMs = 24 * 60 * 60 * 1000
    const days = Math.floor(diffMs / dayMs)

    if (days <= 0) return 'Today'
    if (days === 1) return '1 day ago'
    if (days < 30) return `${days} days ago`
    return date.toLocaleDateString()
  }

  const handleAddToCart = async (product: Product) => {
    if (!user) {
      snackbar.error('Please login to add items to cart')
      return
    }
    try {
      addItem({
        productId: product.id,
        quantity: 1,
        product: {
          id: product.id,
          title: product.title,
          price: Number(product.price),
          imageUrl: product.imageUrl,
          stock: product.stock,
        },
      })
      snackbar.success('Added to cart!')
      openDrawer()
    } catch (error) {
      snackbar.error('Failed to add to cart')
    }
  }

  const sortedProducts = [...products].sort((a, b) => {
    if (sortBy === 'newest') {
      return 0
    } else if (sortBy === 'price_low') {
      return Number(a.price) - Number(b.price)
    } else if (sortBy === 'price_high') {
      return Number(b.price) - Number(a.price)
    }
    return 0
  })

  const getMemberYear = () => {
    if (!seller?.memberSince) return new Date().getFullYear()
    return new Date(seller.memberSince).getFullYear()
  }

  if (loading) {
    return <SellerSkeleton />
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background relative z-10 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400 mb-4">{error}</p>
          <button
            onClick={() => fetchSellerProfile()}
            className="px-4 py-2 rounded-lg bg-accent-cyan text-black font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!seller) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="max-w-7xl mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Seller Not Found</h1>
          <p className="text-gray-400 mb-8">The seller you're looking for doesn't exist or is no longer active.</p>
          <Link href="/" className="text-accent hover:underline">
            Back to Marketplace
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Navigation />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
        >
          <span className="text-lg">←</span>
          <span>Back to store</span>
        </Link>

        {/* Seller Header Card */}
        <div className="bg-card rounded-2xl border border-card-border p-6 lg:p-8 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            {/* Left Side - Seller Info */}
            <div className="flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                <h1 className={`text-2xl lg:text-3xl font-bold ${seller.isAdmin ? 'text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)]' : 'text-white'}`}>
                  {seller.firstName} {seller.lastName}
                </h1>
                <div className="flex flex-col gap-2">
                  {seller.isAdmin && (
                    <span className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 w-40 bg-gradient-to-r from-amber-500/20 to-red-500/20 text-amber-400 text-sm font-bold rounded-lg border border-amber-500/50 shadow-lg shadow-amber-500/20">
                      <ShieldCheckIcon className="w-4 h-4" />
                      Admin
                    </span>
                  )}
                  <span className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 w-40 bg-accent/20 text-accent text-sm font-medium rounded-lg border border-accent/30">
                    <CheckBadgeIcon className="w-4 h-4" />
                    Verified Seller
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-gray-400 text-sm">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-accent"></span>
                  Global
                </span>
                <span className="flex items-center gap-1">
                  <BuildingStorefrontIcon className="w-4 h-4" />
                  Member since {getMemberYear()}
                </span>
              </div>
            </div>

            {/* Right Side - Stats */}
            <div className="flex flex-wrap gap-6 lg:gap-10">
              {/* Rating */}
              <div className="text-center lg:text-right">
                <button type="button" onClick={handleScrollToReviews} className="group">
                  <div className="flex items-center gap-2 justify-center lg:justify-end">
                    <span className="text-3xl font-bold text-accent group-hover:text-accent-cyan transition-colors">{seller.averageRating.toFixed(1)}</span>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <StarIconSolid
                          key={star}
                          className={`w-4 h-4 ${star <= seller.averageRating ? 'text-yellow-400' : 'text-gray-600'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-gray-400 text-sm group-hover:text-accent transition-colors">{seller.reviewCount} Reviews</p>
                </button>
              </div>

              {/* Sales */}
              <div className="text-center lg:text-right">
                <p className="text-sm text-gray-400 mb-1">Sales</p>
                <p className="text-2xl font-bold text-accent flex items-center gap-1 justify-center lg:justify-end">
                  <span className="text-lg">📈</span>
                  {seller.totalSales}
                </p>
              </div>

              {/* Response Time */}
              <div className="text-center lg:text-right">
                <p className="text-sm text-gray-400 mb-1">Response</p>
                <p className="text-lg font-semibold text-white flex items-center gap-1 justify-center lg:justify-end">
                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                  {'< 2 hours'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Listings */}
          <div className="lg:col-span-3">
            {/* Listings Section */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-white">Listings</h2>
                  <span className="text-gray-400 text-sm">{products.length} items available</span>
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-card border border-card-border rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="newest">Newest Arrivals</option>
                  <option value="price_low">Price: Low to High</option>
                  <option value="price_high">Price: High to Low</option>
                </select>
              </div>

              {/* Products Grid */}
              {sortedProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {sortedProducts.map((product) => (
                    <Link
                      href={`/products/${product.slug || product.id}`}
                      key={product.id}
                      className="bg-card/50 hover:bg-card border border-card-border rounded-xl p-4 transition-all duration-300 group block h-full cursor-pointer hover:border-accent/50 hover:shadow-lg hover:shadow-accent/5"
                    >
                      <div className="flex gap-4">
                        <div className="w-24 h-24 shrink-0 bg-gray-800/50 rounded-lg flex items-center justify-center">
                          {product.imageUrl ? (
                            <Image
                              src={product.imageUrl}
                              alt={product.title}
                              width={96}
                              height={96}
                              loading="lazy"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <ShoppingBagIcon className="w-12 h-12 text-gray-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg line-clamp-1 text-white mb-1 group-hover:text-accent transition-colors">
                            {product.title}
                          </h3>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs text-accent-cyan bg-accent-cyan/10 px-2 py-0.5 rounded">
                              {product.category.name}
                            </span>
                            <span className="text-xs text-gray-400">
                              {product.region || 'Global'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex flex-col">
                              <span className="text-xl font-bold text-accent-cyan">
                                {convertPrice(Number(product.price))}
                              </span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                handleAddToCart(product)
                              }}
                              disabled={product.stock === 0}
                              className="px-4 py-2 bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 text-black text-sm font-semibold rounded-lg transition-all relative z-10"
                            >
                              Add to Cart
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-4 border-t border-card-border/50">
                        <div className="flex items-center gap-1.5 text-sm text-gray-400">
                          <StarIcon className="w-4 h-4 text-accent-yellow fill-accent-yellow" />
                          <span>{Number(product.averageRating || 0).toFixed(1)} ({product.totalReviews || 0})</span>
                        </div>
                        <div className={`text-sm ${isLowStock(product.stock) ? 'text-accent-yellow' : 'text-gray-400'}`}>
                          {product.stock} in stock
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="bg-card rounded-xl border border-card-border p-8 text-center">
                  <ShoppingCartIcon className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                  <p className="text-gray-400">No products available</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Reviews and Trust Grid - Aligned Horizontally */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
          {/* Reviews Section */}
          <div ref={reviewsSectionRef} className="lg:col-span-2">
            <div>
              <div className="flex items-center gap-2 mb-6">
                <StarIcon className="w-5 h-5 text-accent" />
                <h2 className="text-xl font-bold text-white">Latest Reviews</h2>
              </div>

              <div className="bg-card rounded-xl border border-card-border p-6">
                {reviews.length === 0 && !reviewsLoading ? (
                  <div className="text-center py-8">
                    <StarIcon className="w-16 h-16 text-gray-600 mx-auto mb-4 stroke-1" />
                    <h3 className="text-lg font-medium text-white mb-2">No reviews yet</h3>
                    <p className="text-gray-400 text-sm">No reviews yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((review) => (
                      <div key={review.id} className="rounded-xl border border-card-border bg-background/40 p-4">
                        <div className="flex gap-0.5 mb-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <StarIconSolid
                              key={star}
                              className={`w-4 h-4 ${star <= review.rating ? 'text-yellow-400' : 'text-gray-600'}`}
                            />
                          ))}
                        </div>
                        <p className="text-sm text-gray-300 mb-2">
                          {review.buyerName} • {formatRelativeDate(review.createdAt)}
                        </p>
                        <p className="text-xs text-gray-500 mb-2">
                          Product: {review.productTitle}
                        </p>
                        <p className="text-sm text-gray-200 mb-3">{review.reviewText?.trim() || 'No comment provided.'}</p>
                        <span className="inline-flex items-center rounded-md border border-green-500/30 bg-green-500/10 px-2 py-1 text-xs text-green-400">
                          Verified Purchase
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {reviewsHasMore && (
                  <div className="mt-5 flex justify-center">
                    <button
                      type="button"
                      onClick={() => fetchSellerReviews(reviewsPage + 1, true)}
                      disabled={reviewsLoading}
                      className="px-4 py-2 rounded-lg border border-card-border bg-card hover:bg-white/5 text-sm text-white disabled:opacity-60"
                    >
                      {reviewsLoading ? 'Loading...' : 'Load More'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Trust Card */}
          <div className="lg:col-span-1">
            <div>
              <div className="flex items-center gap-2 mb-6">
                <ShieldCheckIcon className="w-5 h-5 text-accent" />
                <h2 className="text-xl font-bold text-white">Trust</h2>
              </div>

              <div className="bg-card rounded-xl border border-card-border p-6 space-y-6">
                {/* Verified */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-accent/20 rounded-lg flex items-center justify-center shrink-0">
                    <CheckBadgeIcon className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-medium text-white">Verified</h3>
                    <p className="text-sm text-gray-400">Identity confirmed via secure system</p>
                  </div>
                </div>

                {/* Established */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-accent/20 rounded-lg flex items-center justify-center shrink-0">
                    <BuildingStorefrontIcon className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-medium text-white">Established</h3>
                    <p className="text-sm text-gray-400">Member since {getMemberYear()}</p>
                  </div>
                </div>

                {/* Fast Ship */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-accent/20 rounded-lg flex items-center justify-center shrink-0">
                    <TruckIcon className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-medium text-white">Fast Ship</h3>
                    <p className="text-sm text-gray-400">Known for instant delivery</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div >
  )
}
