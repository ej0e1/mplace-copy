'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Head from 'next/head'
import Image from 'next/image'
import {
  ShoppingCartIcon,
  StarIcon,
  ShieldCheckIcon,
  ClockIcon,
  BuildingStorefrontIcon,
  EyeIcon,
} from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import InlineSpinner from '@/src/components/InlineSpinner'

interface ProductVariant {
  id: string
  variantName: string
  price: string | number
  stock: number
  warrantyHours?: number | null
}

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
  deliveryText?: string
  regionText?: string
  deliveryType: 'AUTO' | 'MANUAL'
  warrantyHours: number
  variants?: ProductVariant[]
  category: {
    id: string
    name: string
    slug: string
  }
  seller: {
    id: string
    firstName: string
    lastName: string
    email: string
    isAdmin?: boolean
  }
}

interface ProductReview {
  id: string
  rating: number
  reviewText?: string | null
  createdAt: string
  buyerName: string
  verifiedPurchase: boolean
}

export default function ProductDetailPage() {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()
  const { user } = useAuthStore()
  const { addItem } = useCartStore()
  const { openDrawer } = useCartDrawer()
  const { convertPrice } = useCurrencyStore()
  const [product, setProduct] = useState<Product | null>(null)
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [addingToCart, setAddingToCart] = useState(false)
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [reviewsPage, setReviewsPage] = useState(1)
  const [reviewsTotalPages, setReviewsTotalPages] = useState(1)
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewsRequested, setReviewsRequested] = useState(false)
  const [shouldLoadReviews, setShouldLoadReviews] = useState(false)
  const [initialReviewPage, setInitialReviewPage] = useState(1)
  const reviewsSectionRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (params.id) {
      const requestedPage = Number(searchParams.get('reviewPage') || '1')
      const initialPage = Number.isFinite(requestedPage) && requestedPage > 0 ? Math.floor(requestedPage) : 1
      setInitialReviewPage(initialPage)
      setReviewsRequested(false)
      setShouldLoadReviews(false)
      setReviews([])
      setReviewsPage(initialPage)
      setReviewsTotalPages(1)
      fetchProduct()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]) // Intentionally omitting searchParams to prevent complete refetches on pagination

  useEffect(() => {
    if (!product || !reviewsSectionRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadReviews(true)
        }
      },
      { rootMargin: '200px 0px' }
    )

    observer.observe(reviewsSectionRef.current)
    return () => observer.disconnect()
  }, [product])

  useEffect(() => {
    if (!product || !shouldLoadReviews || reviewsRequested || !params.id) return
    setReviewsRequested(true)
    void fetchReviews(initialReviewPage, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, shouldLoadReviews, reviewsRequested, initialReviewPage, params.id])

  const fetchProduct = async () => {
    setLoading(true)
    try {
      const res = await api.get(`/products/${params.id}`)
      const fetchedProduct = res.data
      setProduct(fetchedProduct)
      if (fetchedProduct.variants && fetchedProduct.variants.length > 0) {
        setSelectedVariant(fetchedProduct.variants[0])
      }
      setError(null)
    } catch (error) {
      console.error('Failed to fetch product:', error)
      setError('Failed to load product. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const fetchReviews = async (page: number, syncUrl = true) => {
    if (!params.id) return
    setReviewsLoading(true)
    try {
      const res = await api.get(`/products/${params.id}/reviews`, {
        params: { page, limit: 3 },
      })
      const incoming = (res.data?.reviews || []) as ProductReview[]
      const currentPage = Number(res.data?.currentPage || page)
      const totalPages = Number(res.data?.totalPages || 1)

      setReviews(incoming)
      setReviewsPage(currentPage)
      setReviewsTotalPages(totalPages)
      if (syncUrl) {
        const query = new URLSearchParams(searchParams.toString())
        query.set('reviewPage', String(currentPage))
        router.replace(`/products/${params.id}?${query.toString()}`, { scroll: false })
      }
    } catch (error) {
      console.error('Failed to fetch product reviews:', error)
      setReviews([])
      setReviewsTotalPages(1)
    } finally {
      setReviewsLoading(false)
    }
  }

  const handleReviewPageChange = (page: number) => {
    setShouldLoadReviews(true)
    void fetchReviews(page, true)
  }

  const handleScrollToReviews = () => {
    setShouldLoadReviews(true)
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

  const handleAddToCart = () => {
    if (!product) return
    setAddingToCart(true)

    const displayPrice = selectedVariant ? Number(selectedVariant.price) : Number(product.price)
    const displayStock = selectedVariant ? selectedVariant.stock : product.stock

    addItem({
      productId: product.id,
      variantId: selectedVariant?.id,
      quantity,
      product: {
        id: product.id,
        title: product.title,
        price: displayPrice,
        imageUrl: product.imageUrl,
        stock: displayStock,
        variantName: selectedVariant?.variantName,
      },
    })
    setTimeout(() => {
      setAddingToCart(false)
      openDrawer()
    }, 300)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-white relative z-10">
        <Navigation />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
          >
            <span className="text-lg">←</span>
            <span>Back to store</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="aspect-square bg-white/5 rounded-2xl animate-pulse"></div>
            <div className="space-y-6 animate-pulse">
              <div className="h-10 bg-white/5 rounded w-3/4"></div>
              <div className="h-32 bg-white/5 rounded-2xl"></div>
              <div className="h-24 bg-white/5 rounded-2xl"></div>
              <div className="h-24 bg-white/5 rounded-2xl"></div>
              <div className="space-y-2">
                <div className="h-4 bg-white/5 rounded w-28"></div>
                <div className="h-12 bg-white/5 rounded-lg w-52"></div>
              </div>
              <div className="h-14 bg-white/5 rounded-xl w-full"></div>
            </div>
          </div>

          <div className="mt-12 rounded-xl border border-card-border bg-card p-6 animate-pulse">
            <div className="h-5 w-40 bg-white/5 rounded mb-4"></div>
            <div className="h-20 w-full bg-white/5 rounded"></div>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background relative z-10">
        <Navigation />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-center">
          <p className="text-gray-400 mb-4">{error}</p>
          <button
            onClick={() => fetchProduct()}
            className="px-4 py-2 rounded-lg bg-accent-cyan text-black font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-white text-xl">Product not found</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-white relative z-10">
      <Head>
        {reviewsPage > 1 && (
          <link rel="prev" href={`/products/${params.id}?reviewPage=${reviewsPage - 1}`} />
        )}
        {reviewsPage < reviewsTotalPages && (
          <link rel="next" href={`/products/${params.id}?reviewPage=${reviewsPage + 1}`} />
        )}
      </Head>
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Left: Product Image */}
          <div className="space-y-4">
            <div className="aspect-square bg-white rounded-2xl p-8 flex items-center justify-center">
              {product.imageUrl ? (
                <Image
                  src={product.imageUrl}
                  alt={product.title}
                  width={640}
                  height={640}
                  priority
                  className="w-full h-full object-contain"
                />
              ) : (
                <ShoppingCartIcon className="w-32 h-32 text-gray-400" />
              )}
            </div>
            {/* Category Tags */}
            <div className="flex gap-2 flex-wrap">
              <span className="px-4 py-2 bg-card rounded-lg text-sm text-gray-300 border border-card-border">
                {product.category.name}
              </span>
              <span className={`px-4 py-2 rounded-lg text-sm border ${product.deliveryType === 'AUTO'
                ? 'bg-green-500/10 text-green-400 border-green-500/20'
                : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                }`}>
                {product.deliveryType === 'AUTO' ? 'Instant Delivery' : 'Manual Delivery'}
              </span>
            </div>
          </div>

          {/* Right: Product Details */}
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold mb-4">{product.title}</h1>
              <div className="glass rounded-2xl p-6 border border-card-border mb-6">
                <h2 className="text-lg font-semibold mb-3 text-gray-300">Description</h2>
                <p className="text-gray-400 text-base leading-relaxed whitespace-pre-wrap">
                  {product.description || 'No description provided.'}
                </p>
              </div>
            </div>

            {/* Seller Info */}
            <div className="glass rounded-2xl p-6 border border-card-border">
              <div className="flex items-center gap-3 mb-4">
                <BuildingStorefrontIcon className="w-5 h-5 text-accent-cyan" />
                <div>
                  <Link
                    href={`/sellers/${product.seller.id}`}
                    className={`font-semibold transition-colors ${product.seller.isAdmin
                      ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]'
                      : 'hover:text-accent-cyan'
                      }`}
                  >
                    {product.seller.firstName} {product.seller.lastName}
                  </Link>
                  <div className="flex items-center gap-4 mt-2 text-sm text-gray-400">
                    <div className="flex items-center gap-1">
                      <StarIcon className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                      <button
                        type="button"
                        onClick={handleScrollToReviews}
                        className="hover:text-accent transition-colors"
                      >
                        {Number(product.averageRating || 0).toFixed(1)} ({product.totalReviews || 0})
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <EyeIcon className="w-4 h-4 text-orange-500" />
                      <span className={(selectedVariant ? selectedVariant.stock : product.stock) < 10 ? 'text-orange-500' : ''}>
                        {selectedVariant ? selectedVariant.stock : product.stock} in stock
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Price */}
            <div className="glass rounded-2xl p-6 border border-card-border">
              <div className="mb-4">
                <span className="text-4xl font-bold text-accent-cyan">
                  {convertPrice(selectedVariant ? Number(selectedVariant.price) : Number(product.price))}
                </span>
                {selectedVariant && (
                  <span className="ml-3 px-3 py-1 bg-white/10 text-white rounded-full text-sm font-medium border border-white/20 align-top">
                    Variant Pricing
                  </span>
                )}
              </div>

              {/* Variant Selector */}
              {product.variants && product.variants.length > 0 && (
                <div className="mt-4 border-t border-card-border pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold tracking-wide text-gray-300 uppercase">Select Plan</h3>
                    <span className="text-[11px] text-gray-500">
                      {product.variants.length} option{product.variants.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariant(v)
                          setQuantity(1)
                        }}
                        className={`text-left p-3 rounded-lg border transition-all duration-200 ${selectedVariant?.id === v.id
                          ? 'bg-gradient-to-br from-cyan-500/15 to-transparent border-cyan-400/60 shadow-[0_0_0_1px_rgba(34,211,238,0.25),0_12px_30px_rgba(6,182,212,0.16)]'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/30 hover:bg-white/[0.05]'
                          }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className={`text-xs font-semibold ${selectedVariant?.id === v.id ? 'text-cyan-300' : 'text-white'}`}>
                              {v.variantName}
                            </p>
                            <p className="text-[11px] text-gray-400 mt-1">
                              {v.warrantyHours && v.warrantyHours > 0
                                ? `${Math.floor(v.warrantyHours / 24)} day warranty`
                                : 'No warranty'}
                            </p>
                          </div>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${selectedVariant?.id === v.id
                            ? 'border-cyan-400/50 text-cyan-300 bg-cyan-500/10'
                            : 'border-white/15 text-gray-300 bg-white/5'
                            }`}>
                            {v.stock} stock
                          </span>
                        </div>
                        <p className={`mt-2 text-sm font-bold ${selectedVariant?.id === v.id ? 'text-cyan-300' : 'text-gray-100'}`}>
                          {convertPrice(Number(v.price))}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quantity Selector */}
            <div className="glass rounded-2xl p-6 border border-card-border">
              <label className="block text-sm font-medium mb-3 text-gray-300">
                Quantity
              </label>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 border border-card-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 transition-colors"
                    disabled={quantity <= 1}
                  >
                    -
                  </button>
                  <span className="px-6 py-2 min-w-[60px] text-center">{quantity}</span>
                  <button
                    onClick={() => setQuantity(Math.min(selectedVariant ? selectedVariant.stock : product.stock, quantity + 1))}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 transition-colors"
                    disabled={quantity >= (selectedVariant ? selectedVariant.stock : product.stock)}
                  >
                    +
                  </button>
                </div>
                <span className="text-sm text-gray-400">{(selectedVariant ? selectedVariant.stock : product.stock)} available</span>
              </div>
            </div>

            {/* Add to Cart Button */}
            <button
              onClick={handleAddToCart}
              disabled={(selectedVariant ? selectedVariant.stock : product.stock) === 0 || addingToCart}
              className="w-full py-4 bg-accent-cyan hover:bg-accent-cyan/90 rounded-xl font-semibold text-lg text-black transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {addingToCart ? <InlineSpinner className="text-black" /> : <ShoppingCartIcon className="w-6 h-6" />}
              {addingToCart
                ? 'Adding...'
                : `Add to cart • ${convertPrice((selectedVariant ? Number(selectedVariant.price) : Number(product.price)) * quantity)}`}
            </button>

            {/* Delivery & Protection Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-gray-400">
                <ClockIcon className="w-5 h-5 text-accent-cyan" />
                <span>{product.deliveryText || 'Instant digital delivery'}</span>
              </div>
              <div className="flex items-center gap-3 text-gray-400">
                <ShieldCheckIcon className="w-5 h-5 text-accent-cyan" />
                <span>
                  {(selectedVariant && selectedVariant.warrantyHours !== null && selectedVariant.warrantyHours !== undefined)
                    ? (selectedVariant.warrantyHours > 0 ? `${Math.floor(selectedVariant.warrantyHours / 24)} Day Warranty` : 'No Warranty')
                    : (product.warrantyHours > 0 ? `${Math.floor(product.warrantyHours / 24)} Day Warranty` : 'No Warranty')
                  }
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Additional Info Section */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass rounded-2xl p-6 border border-card-border">
            <h3 className="text-sm font-medium text-gray-400 mb-2">Platform</h3>
            <p className="text-lg font-semibold">{product.category.name}</p>
          </div>
          <div className="glass rounded-2xl p-6 border border-card-border">
            <h3 className="text-sm font-medium text-gray-400 mb-2">Region</h3>
            <p className="text-lg font-semibold">{product.regionText || product.region || 'Global'}</p>
          </div>
          <div className="glass rounded-2xl p-6 border border-card-border">
            <h3 className="text-sm font-medium text-gray-400 mb-2">Delivery</h3>
            <p className="text-lg font-semibold">{product.deliveryText || 'Instant digital delivery'}</p>
          </div>
        </div>

        <div ref={reviewsSectionRef} className="mt-10">
          <div className="flex items-center gap-2 mb-6">
            <StarIcon className="w-5 h-5 text-accent" />
            <h2 className="text-xl font-bold text-white">Latest Reviews</h2>
          </div>

          <div className="bg-card rounded-xl border border-card-border p-6">
            {!shouldLoadReviews && !reviewsRequested ? (
              <div className="text-center py-8">
                <button
                  type="button"
                  onClick={() => setShouldLoadReviews(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-card-border bg-white/5 px-4 py-2 text-sm text-gray-200 hover:bg-white/10 transition-colors"
                >
                  Load reviews
                </button>
              </div>
            ) : reviewsLoading && reviews.length === 0 ? (
              <div className="text-center py-8">
                <span className="inline-flex items-center gap-2 text-sm text-gray-400">
                  <InlineSpinner className="text-accent-cyan" />
                  Loading reviews...
                </span>
              </div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-8">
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
                    <p className="text-sm text-gray-200 mb-3">{review.reviewText?.trim() || 'No comment provided.'}</p>
                    <span className="inline-flex items-center rounded-md border border-green-500/30 bg-green-500/10 px-2 py-1 text-xs text-green-400">
                      Verified Purchase
                    </span>
                  </div>
                ))}
              </div>
            )}

            {reviewsTotalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-2">
                {Array.from({ length: reviewsTotalPages }, (_, idx) => idx + 1).map((pageNum) => {
                  const isActive = pageNum === reviewsPage
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => handleReviewPageChange(pageNum)}
                      disabled={reviewsLoading}
                      className={`min-w-9 h-9 px-3 rounded-lg border text-sm transition-colors ${isActive
                        ? 'bg-accent-cyan text-black border-accent-cyan'
                        : 'bg-card text-gray-200 border-card-border hover:bg-white/10 hover:border-gray-500'
                        } disabled:opacity-60`}
                    >
                      {pageNum}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
