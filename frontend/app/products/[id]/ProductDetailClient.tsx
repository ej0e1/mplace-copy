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
    ChevronRightIcon,
    CheckBadgeIcon,
    ArrowPathIcon,
    GlobeAltIcon,
    DevicePhoneMobileIcon,
    CheckIcon,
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

    const warrantyText = (selectedVariant && selectedVariant.warrantyHours != null)
        ? (selectedVariant.warrantyHours > 0 ? `${Math.floor(selectedVariant.warrantyHours / 24)} Day Warranty` : 'No Warranty')
        : (product.warrantyHours > 0 ? `${Math.floor(product.warrantyHours / 24)} Day Warranty` : 'No Warranty');

    return (
        <div className="min-h-screen bg-[#09090b] text-white font-sans selection:bg-accent-cyan/30">
            <Navigation />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">

                {/* Breadcrumb Navigation */}
                <nav className="flex items-center space-x-2 text-sm text-zinc-500 mb-8 sm:mb-12" aria-label="Breadcrumb">
                    <Link href="/" className="hover:text-zinc-300 transition-colors">Store</Link>
                    <ChevronRightIcon className="w-3.5 h-3.5" />
                    <Link href={`/?category=${product.category.slug}`} className="hover:text-zinc-300 transition-colors">{product.category.name}</Link>
                    <ChevronRightIcon className="w-3.5 h-3.5" />
                    <span className="text-zinc-300 truncate max-w-[200px] sm:max-w-none" aria-current="page">{product.title}</span>
                </nav>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">

                    {/* Left Column: Image Centerpiece */}
                    <div className="lg:col-span-7">
                        <div className="sticky top-24">
                            {/* Tags above image on mobile, inside container on desktop */}
                            <div className="flex flex-wrap gap-2 mb-4 lg:hidden">
                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-800/50 text-zinc-300 border border-zinc-700/50">
                                    {product.category.name}
                                </span>
                                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${product.deliveryType === 'AUTO'
                                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                        : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                                    }`}>
                                    {product.deliveryType === 'AUTO' ? 'Instant Delivery' : 'Manual Delivery'}
                                </span>
                            </div>

                            <div className="relative group">
                                <div className="absolute -inset-0.5 bg-gradient-to-tr from-accent-cyan/20 to-transparent rounded-3xl blur-xl opacity-50 group-hover:opacity-75 transition duration-500"></div>
                                <div className="relative aspect-[4/3] sm:aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800/80 shadow-2xl flex items-center justify-center p-8 sm:p-12">

                                    {/* Desktop tags inside image container for sleeker look */}
                                    <div className="absolute top-4 left-4 hidden lg:flex flex-wrap gap-2 z-10">
                                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-zinc-950/80 text-zinc-300 border border-zinc-800 backdrop-blur-sm shadow-sm">
                                            {product.category.name}
                                        </span>
                                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border backdrop-blur-sm shadow-sm ${product.deliveryType === 'AUTO'
                                                ? 'bg-emerald-950/80 text-emerald-400 border-emerald-900/50'
                                                : 'bg-blue-950/80 text-blue-400 border-blue-900/50'
                                            }`}>
                                            {product.deliveryType === 'AUTO' ? 'Instant Delivery' : 'Manual Delivery'}
                                        </span>
                                    </div>

                                    {product.imageUrl ? (
                                        <Image
                                            src={product.imageUrl}
                                            alt={product.title}
                                            fill
                                            priority
                                            className="object-contain p-8 lg:p-12 drop-shadow-2xl transition-transform duration-700 group-hover:scale-105"
                                        />
                                    ) : (
                                        <div className="w-32 h-32 rounded-3xl bg-zinc-800/50 border border-zinc-700/50 flex items-center justify-center shadow-inner">
                                            <ShoppingCartIcon className="w-12 h-12 text-zinc-600" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: SaaS Buy Box */}
                    <div className="lg:col-span-5">
                        <div className="flex flex-col h-full">

                            {/* Product Header */}
                            <div className="mb-8">
                                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-50 mb-4 leading-[1.15]">
                                    {product.title}
                                </h1>

                                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm border-b border-zinc-800/60 pb-6">
                                    <Link
                                        href={`/sellers/${product.seller.id}`}
                                        prefetch={false}
                                        className="inline-flex items-center gap-2 group"
                                    >
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ring-2 ${product.seller.isAdmin ? 'bg-amber-500/10 ring-amber-500/20 text-amber-500' : 'bg-zinc-800 ring-zinc-700 text-zinc-300'}`}>
                                            {product.seller.isAdmin ? <CheckBadgeIcon className="w-4 h-4" /> : <BuildingStorefrontIcon className="w-4 h-4" />}
                                        </div>
                                        <span className={`font-medium transition-colors ${product.seller.isAdmin ? 'text-amber-500 group-hover:text-amber-400' : 'text-zinc-400 group-hover:text-zinc-200'}`}>
                                            {product.seller.firstName} {product.seller.lastName}
                                        </span>
                                    </Link>

                                    <div className="w-px h-8 bg-zinc-800/60 hidden sm:block"></div>

                                    <button
                                        type="button"
                                        onClick={handleScrollToReviews}
                                        className="flex items-center gap-1.5 focus:outline-none group"
                                    >
                                        <StarIcon className="w-4 h-4 text-amber-500 fill-amber-500 transition-transform group-hover:scale-110" />
                                        <span className="font-semibold text-zinc-300">{Number(product.averageRating || 0).toFixed(1)}</span>
                                        <span className="text-zinc-500 underline decoration-zinc-700 underline-offset-4 group-hover:text-zinc-400">({product.totalReviews || 0} reviews)</span>
                                    </button>
                                </div>
                            </div>

                            {/* Pricing & Selection Panel */}
                            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-6 sm:p-8 backdrop-blur-xl shadow-xl flex-grow">

                                {/* Dynamic Pricing Display */}
                                <div className="flex items-end gap-3 mb-8">
                                    <span className="text-5xl font-extrabold tracking-tight text-white leading-none">
                                        {convertPrice(currentPrice)}
                                    </span>
                                    {product.variants && product.variants.length > 1 && (
                                        <span className="text-lg text-zinc-500 font-medium pb-1.5">
                                            / {selectedVariant?.variantName || 'unit'}
                                        </span>
                                    )}
                                </div>

                                {/* Variants (SaaS Plans) */}
                                {product.variants && product.variants.length > 0 && (
                                    <div className="mb-8">
                                        <div className="flex items-center justify-between mb-4">
                                            <label className="text-sm font-semibold text-zinc-300">Choose your plan</label>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {product.variants.map((v) => {
                                                const isSelected = selectedVariant?.id === v.id;
                                                return (
                                                    <button
                                                        key={v.id}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedVariant(v)
                                                            setQuantity(1)
                                                        }}
                                                        className={`relative flex flex-col items-start p-4 rounded-xl border-2 text-left transition-all duration-200 focus:outline-none ${isSelected
                                                                ? 'border-accent-cyan bg-accent-cyan/5 shadow-[0_4px_14px_rgba(0,212,255,0.1)]'
                                                                : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-800/50'
                                                            }`}
                                                    >
                                                        <div className="flex justify-between w-full mb-1">
                                                            <span className={`font-semibold ${isSelected ? 'text-accent-cyan' : 'text-zinc-300'}`}>
                                                                {v.variantName}
                                                            </span>
                                                            {isSelected && <CheckIcon className="w-5 h-5 text-accent-cyan stroke-2" />}
                                                        </div>
                                                        <span className="text-sm font-medium text-white mb-2">{convertPrice(Number(v.price))}</span>
                                                        <span className={`text-xs px-2 py-0.5 rounded-full ${v.stock > 0 ? (isSelected ? 'bg-accent-cyan/10 text-accent-cyan' : 'bg-zinc-800 text-zinc-400') : 'bg-red-500/10 text-red-400'}`}>
                                                            {v.stock > 0 ? `${v.stock} in stock` : 'Out of stock'}
                                                        </span>
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Quantity Control */}
                                <div className="mb-8">
                                    <label className="block text-sm font-semibold text-zinc-300 mb-4">Quantity</label>
                                    <div className="flex items-center gap-4">
                                        <div className="inline-flex items-center p-1 rounded-xl border border-zinc-800 bg-zinc-900/80 shadow-sm">
                                            <button
                                                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                                disabled={quantity <= 1}
                                                className="w-10 h-10 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                                                aria-label="Decrease quantity"
                                            >
                                                <span className="text-xl leading-none mb-0.5">−</span>
                                            </button>
                                            <span className="w-12 text-center font-semibold text-white tabular-nums">
                                                {quantity}
                                            </span>
                                            <button
                                                onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                                                disabled={quantity >= currentStock}
                                                className="w-10 h-10 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                                                aria-label="Increase quantity"
                                            >
                                                <span className="text-xl leading-none mb-0.5">+</span>
                                            </button>
                                        </div>
                                        {!product.variants?.length && (
                                            <span className={`text-sm ${currentStock > 0 ? (currentStock < 5 ? 'text-amber-400' : 'text-zinc-500') : 'text-red-400'}`}>
                                                {currentStock > 0 ? `${currentStock} available` : 'Out of stock'}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Action Button */}
                                <button
                                    onClick={handleAddToCart}
                                    disabled={currentStock === 0 || addingToCart}
                                    className={`relative w-full h-14 rounded-xl font-bold text-base transition-all duration-300 flex items-center justify-center gap-3 overflow-hidden ${currentStock === 0
                                            ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                            : 'bg-white text-zinc-950 hover:bg-zinc-100 hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.15)] hover:shadow-[0_0_25px_rgba(255,255,255,0.25)]'
                                        }`}
                                >
                                    {addingToCart ? (
                                        <InlineSpinner className="text-zinc-950 w-5 h-5" />
                                    ) : (
                                        <ShoppingCartIcon className={`w-5 h-5 ${currentStock === 0 ? 'opacity-50' : ''} stroke-2`} />
                                    )}
                                    <span className="relative z-10">
                                        {addingToCart
                                            ? 'Adding to Order...'
                                            : currentStock === 0
                                                ? 'Out of Stock'
                                                : `Add to cart — ${convertPrice(totalPrice)}`}
                                    </span>
                                </button>

                                {/* Trust Callouts (Checklist style) */}
                                <div className="mt-8 pt-6 border-t border-zinc-800/60">
                                    <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-4">Includes</p>
                                    <ul className="space-y-3">
                                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                                            <div className="mt-0.5 rounded-full p-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                                                <ClockIcon className="w-3.5 h-3.5" />
                                            </div>
                                            <span><strong className="text-zinc-100 font-medium">{product.deliveryText || 'Instant delivery'}</strong> directly to your account</span>
                                        </li>
                                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                                            <div className="mt-0.5 rounded-full p-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 shrink-0">
                                                <ShieldCheckIcon className="w-3.5 h-3.5" />
                                            </div>
                                            <span><strong className="text-zinc-100 font-medium">{warrantyText}</strong> guarantee</span>
                                        </li>
                                        <li className="flex items-start gap-3 text-sm text-zinc-300">
                                            <div className="mt-0.5 rounded-full p-1 bg-purple-500/10 text-purple-400 border border-purple-500/20 shrink-0">
                                                <GlobeAltIcon className="w-3.5 h-3.5" />
                                            </div>
                                            <span>Valid for <strong className="text-zinc-100 font-medium">{product.regionText || product.region || 'Global'}</strong> accounts</span>
                                        </li>
                                    </ul>
                                </div>

                            </div>
                        </div>
                    </div>
                </div>

                {/* Content Section: 2/3 Description, 1/3 Specs */}
                <div className="mt-16 lg:mt-24 border-t border-zinc-800/60 pt-16">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-16">

                        {/* Description */}
                        <div className="lg:col-span-2">
                            <h2 className="text-2xl font-bold text-white mb-6">About this product</h2>
                            <div className="prose prose-invert prose-zinc max-w-none">
                                <p className="text-zinc-300 text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap break-words">
                                    {product.description || (
                                        <span className="text-zinc-600 italic">The seller has not provided a description for this item.</span>
                                    )}
                                </p>
                            </div>
                        </div>

                        {/* Fast Facts / Specs */}
                        <div className="lg:col-span-1">
                            <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-2xl p-6 sm:p-8">
                                <h3 className="text-lg font-semibold text-white mb-6">Product details</h3>
                                <dl className="space-y-6">
                                    <div className="flex gap-4">
                                        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-zinc-800/80 flex items-center justify-center border border-zinc-700/50">
                                            <DevicePhoneMobileIcon className="w-5 h-5 text-zinc-400" />
                                        </div>
                                        <div>
                                            <dt className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Platform</dt>
                                            <dd className="mt-1 text-sm font-semibold text-zinc-200">{product.category.name}</dd>
                                        </div>
                                    </div>
                                    <div className="flex gap-4">
                                        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-zinc-800/80 flex items-center justify-center border border-zinc-700/50">
                                            <ArrowPathIcon className="w-5 h-5 text-zinc-400" />
                                        </div>
                                        <div>
                                            <dt className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Delivery Method</dt>
                                            <dd className="mt-1 text-sm font-semibold text-zinc-200">{product.deliveryType === 'AUTO' ? 'Instant Access' : 'Manual Fulfillment'}</dd>
                                        </div>
                                    </div>
                                    <div className="flex gap-4">
                                        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-zinc-800/80 flex items-center justify-center border border-zinc-700/50">
                                            <ShieldCheckIcon className="w-5 h-5 text-zinc-400" />
                                        </div>
                                        <div>
                                            <dt className="text-xs font-medium text-zinc-500 uppercase tracking-wide">Warranty</dt>
                                            <dd className="mt-1 text-sm font-semibold text-zinc-200">{warrantyText}</dd>
                                        </div>
                                    </div>
                                </dl>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Reviews Section */}
                <div id="reviews-section" className="mt-16 lg:mt-24 border-t border-zinc-800/60 pt-16">
                    <div className="max-w-4xl mx-auto">
                        <Reviews productId={product.id} />
                    </div>
                </div>

            </main>
        </div>
    )
}
