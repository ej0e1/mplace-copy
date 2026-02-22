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

    // Use initialProduct as state so it can still be updated if needed via fetch, 
    // but it's populated IMMEDIATELY on first render.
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

    return (
        <div className="min-h-screen bg-background text-white relative z-10">
            <Navigation />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Back Button */}
                <Link
                    href="/"
                    prefetch={false}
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
                                        prefetch={false}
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
                                                    </div>
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${selectedVariant?.id === v.id
                                                        ? 'border-cyan-400/50 text-cyan-300 bg-cyan-500/10'
                                                        : 'border-white/15 text-gray-300 bg-white/5'
                                                        }`}>
                                                        {v.stock} stock
                                                    </span>
                                                </div>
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

                <div id="reviews-section">
                    <Reviews productId={product.id} />
                </div>
            </div>
        </div>
    )
}
