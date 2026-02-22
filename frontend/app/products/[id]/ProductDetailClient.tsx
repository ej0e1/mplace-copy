'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import {
    ShoppingCartIcon,
    StarIcon,
    ShieldCheckIcon,
    ClockIcon,
    BuildingStorefrontIcon,
    EyeIcon,
    ArrowLeftIcon,
    CheckBadgeIcon,
} from '@heroicons/react/24/outline'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'
import { useCurrencyStore } from '@/src/store/currency'
import Navigation from '@/src/components/Navigation'
import InlineSpinner from '@/src/components/InlineSpinner'
import Reviews from '@/src/components/Reviews'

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

export default function ProductDetailClient({ initialProduct }: { initialProduct: Product }) {
    const { addItem } = useCartStore()
    const { openDrawer } = useCartDrawer()
    const { convertPrice } = useCurrencyStore()

    const [product] = useState<Product>(initialProduct)
    const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
        product.variants && product.variants.length > 0 ? product.variants[0] : null
    )
    const [quantity, setQuantity] = useState(1)
    const [addingToCart, setAddingToCart] = useState(false)

    const handleScrollToReviews = () => {
        document.getElementById('reviews-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
                imageUrl: product.imageUrl || undefined,
                stock: displayStock,
                variantName: selectedVariant?.variantName,
            },
        })

        setTimeout(() => {
            setAddingToCart(false)
            openDrawer()
        }, 300)
    }

    const currentStock = selectedVariant ? selectedVariant.stock : product.stock
    const currentPrice = selectedVariant ? Number(selectedVariant.price) : Number(product.price)
    const totalPrice = currentPrice * quantity

    return (
        <div className="min-h-screen bg-[#0a0a0f] text-white relative z-10">
            <Navigation />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10">
                {/* Back Link - touch-friendly */}
                <Link
                    href="/"
                    prefetch={false}
                    className="inline-flex items-center gap-2 min-h-[44px] text-sm text-gray-400 hover:text-white mb-6 lg:mb-8 transition-colors group -ml-1 pl-1"
                >
                    <ArrowLeftIcon className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                    <span>Back to store</span>
                </Link>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
                    {/* Left: Product Image & Meta */}
                    <div className="lg:col-span-6 space-y-6">
                        {/* Image Container */}
                        <div className="relative aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-white/[0.04] to-white/[0.01] border border-white/[0.06] shadow-2xl shadow-black/30">
                            {product.imageUrl ? (
                                <Image
                                    src={product.imageUrl}
                                    alt={product.title}
                                    width={640}
                                    height={640}
                                    priority
                                    className="w-full h-full object-contain p-4 sm:p-6"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center p-6 sm:p-12">
                                    <div className="w-28 h-28 rounded-2xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center">
                                        <ShoppingCartIcon className="w-14 h-14 text-gray-600" />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Badges */}
                        <div className="flex flex-wrap gap-2">
                            <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.05] border border-white/[0.08] text-gray-300">
                                {product.category.name}
                            </span>
                            <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium border ${
                                product.deliveryType === 'AUTO'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                    : 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                            }`}>
                                {product.deliveryType === 'AUTO' ? 'Instant Delivery' : 'Manual Delivery'}
                            </span>
                        </div>
                    </div>

                    {/* Right: Product Info & Purchase */}
                    <div className="lg:col-span-6">
                        <div className="lg:sticky lg:top-24 space-y-6">
                            {/* Title */}
                            <div>
                                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-white leading-tight tracking-tight">
                                    {product.title}
                                </h1>
                            </div>

                            {/* Seller & Stats */}
                            <div className="flex items-center gap-4 flex-wrap gap-y-2">
                                <Link
                                    href={`/sellers/${product.seller.id}`}
                                    prefetch={false}
                                    className={`inline-flex items-center gap-2 text-sm font-medium transition-colors ${
                                        product.seller.isAdmin
                                            ? 'text-amber-400 hover:text-amber-300'
                                            : 'text-gray-400 hover:text-accent-cyan'
                                    }`}
                                >
                                    <BuildingStorefrontIcon className="w-4 h-4" />
                                    {product.seller.firstName} {product.seller.lastName}
                                    {product.seller.isAdmin && (
                                        <CheckBadgeIcon className="w-4 h-4 text-amber-400" />
                                    )}
                                </Link>
                                <div className="flex items-center gap-4 text-sm text-gray-500">
                                    <button
                                        type="button"
                                        onClick={handleScrollToReviews}
                                        className="inline-flex items-center gap-1.5 hover:text-gray-300 transition-colors"
                                    >
                                        <StarIcon className="w-4 h-4 text-amber-400/80 fill-amber-400/80" />
                                        {Number(product.averageRating || 0).toFixed(1)} ({product.totalReviews || 0})
                                    </button>
                                    <span className={`inline-flex items-center gap-1.5 ${currentStock < 10 ? 'text-amber-400' : ''}`}>
                                        <EyeIcon className="w-4 h-4" />
                                        {currentStock} in stock
                                    </span>
                                </div>
                            </div>

                            {/* Price & Plan Section */}
                            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6">
                                <div className="flex items-baseline gap-2 mb-5">
                                    <span className="text-3xl sm:text-4xl font-bold text-white">
                                        {convertPrice(currentPrice)}
                                    </span>
                                    {product.variants && product.variants.length > 1 && (
                                        <span className="text-sm text-gray-500 font-normal">
                                            / {selectedVariant?.variantName || 'unit'}
                                        </span>
                                    )}
                                </div>

                                {product.variants && product.variants.length > 0 && (
                                    <div className="mb-5">
                                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">
                                            Select plan
                                        </p>
                                        <div className="grid grid-cols-2 gap-2 sm:gap-3">
                                            {product.variants.map((v) => (
                                                <button
                                                    key={v.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedVariant(v)
                                                        setQuantity(1)
                                                    }}
                                                    className={`relative text-left p-4 min-h-[72px] sm:min-h-0 rounded-lg border transition-all duration-200 ${
                                                        selectedVariant?.id === v.id
                                                            ? 'border-accent-cyan/50 bg-accent-cyan/5 shadow-[0_0_0_1px_rgba(0,212,255,0.15)]'
                                                            : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.15] hover:bg-white/[0.04]'
                                                    }`}
                                                >
                                                    {selectedVariant?.id === v.id && (
                                                        <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent-cyan" />
                                                    )}
                                                    <p className={`text-sm font-semibold truncate ${selectedVariant?.id === v.id ? 'text-white' : 'text-gray-300'}`}>
                                                        {v.variantName}
                                                    </p>
                                                    <p className="text-xs text-gray-500 mt-0.5">{v.stock} available</p>
                                                    <p className="text-sm font-medium text-accent-cyan mt-1">{convertPrice(Number(v.price))}</p>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Quantity */}
                                <div className="mb-5">
                                    <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
                                        Quantity
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                                        <div className="inline-flex items-center rounded-lg border border-white/[0.08] bg-white/[0.02] overflow-hidden min-h-[44px]">
                                            <button
                                                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                                disabled={quantity <= 1}
                                                className="min-w-[44px] min-h-[44px] flex items-center justify-center px-4 py-2.5 text-gray-400 hover:text-white hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed transition-colors active:bg-white/[0.08]"
                                            >
                                                −
                                            </button>
                                            <span className="px-5 py-2.5 min-w-[48px] text-center font-medium text-white border-x border-white/[0.08] flex items-center justify-center">
                                                {quantity}
                                            </span>
                                            <button
                                                onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                                                disabled={quantity >= currentStock}
                                                className="min-w-[44px] min-h-[44px] flex items-center justify-center px-4 py-2.5 text-gray-400 hover:text-white hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed transition-colors active:bg-white/[0.08]"
                                            >
                                                +
                                            </button>
                                        </div>
                                        <span className="text-sm text-gray-500">{currentStock} available</span>
                                    </div>
                                </div>

                                {/* Add to Cart */}
                                <button
                                    onClick={handleAddToCart}
                                    disabled={currentStock === 0 || addingToCart}
                                    className="w-full min-h-[52px] py-4 rounded-xl font-semibold text-base text-black bg-accent-cyan hover:bg-accent-cyan/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-accent-cyan/20 hover:shadow-accent-cyan/30 active:scale-[0.99]"
                                >
                                    {addingToCart ? (
                                        <InlineSpinner className="text-black" />
                                    ) : (
                                        <ShoppingCartIcon className="w-5 h-5" />
                                    )}
                                    {addingToCart ? 'Adding...' : `Add to cart — ${convertPrice(totalPrice)}`}
                                </button>
                            </div>

                            {/* Trust Badges */}
                            <div className="flex flex-col gap-3 py-2">
                                <div className="flex items-center gap-3 text-sm text-gray-400">
                                    <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center shrink-0">
                                        <ClockIcon className="w-4 h-4 text-accent-cyan/80" />
                                    </div>
                                    <span>{product.deliveryText || 'Instant digital delivery'}</span>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-gray-400">
                                    <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center shrink-0">
                                        <ShieldCheckIcon className="w-4 h-4 text-accent-cyan/80" />
                                    </div>
                                    <span>
                                        {(selectedVariant && selectedVariant.warrantyHours != null)
                                            ? (selectedVariant.warrantyHours > 0 ? `${Math.floor(selectedVariant.warrantyHours / 24)} day warranty` : 'No warranty')
                                            : (product.warrantyHours > 0 ? `${Math.floor(product.warrantyHours / 24)} day warranty` : 'No warranty')
                                        }
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Description */}
                <div className="mt-12 lg:mt-16">
                    <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4">Description</h2>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-6">
                        <p className="text-gray-300 text-[15px] leading-relaxed whitespace-pre-wrap break-words overflow-hidden">
                            {product.description || (
                                <span className="text-gray-500 italic">No description provided.</span>
                            )}
                        </p>
                    </div>
                </div>

                {/* Specs Grid */}
                <div className="mt-10 grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Platform</p>
                        <p className="text-white font-semibold">{product.category.name}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Region</p>
                        <p className="text-white font-semibold">{product.regionText || product.region || 'Global'}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Delivery</p>
                        <p className="text-white font-semibold">{product.deliveryText || 'Instant digital delivery'}</p>
                    </div>
                </div>

                {/* Reviews */}
                <div id="reviews-section" className="mt-14">
                    <Reviews productId={product.id} />
                </div>
            </div>
        </div>
    )
}
