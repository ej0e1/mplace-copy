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
    DocumentCheckIcon,
    CreditCardIcon,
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

type TabId = 'description' | 'specifications' | 'reviews'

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
    const [activeTab, setActiveTab] = useState<TabId>('description')

    const handleScrollToReviews = () => {
        setActiveTab('reviews')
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
        : (product.warrantyHours > 0 ? `${Math.floor(product.warrantyHours / 24)} Day Warranty` : 'No Warranty')

    const tabs: { id: TabId; label: string }[] = [
        { id: 'description', label: 'Description' },
        { id: 'specifications', label: 'Specifications' },
        { id: 'reviews', label: `Reviews (${product.totalReviews || 0})` },
    ]

    return (
        <div className="min-h-screen bg-background text-white relative z-10">
            <Navigation />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10">
                {/* Breadcrumb */}
                <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
                    <Link href="/" prefetch={false} className="hover:text-accent-cyan transition-colors">
                        Home
                    </Link>
                    <span>/</span>
                    <Link href={product.category.slug ? `/?category=${product.category.slug}` : '/'} prefetch={false} className="hover:text-accent-cyan transition-colors">
                        {product.category.name}
                    </Link>
                    <span>/</span>
                    <span className="text-gray-300">{product.title}</span>
                </nav>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
                    {/* Left: Product Image */}
                    <div className="space-y-4">
                        <div className="aspect-square bg-white rounded-xl p-6 sm:p-8 flex items-center justify-center shadow-lg">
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
                                <ShoppingCartIcon className="w-24 h-24 sm:w-32 sm:h-32 text-gray-300" />
                            )}
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            <span className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 border border-white/10 text-gray-400">
                                {product.category.name}
                            </span>
                            <span className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                                product.deliveryType === 'AUTO'
                                    ? 'bg-green-500/10 text-green-400 border-green-500/20'
                                    : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                            }`}>
                                {product.deliveryType === 'AUTO' ? 'Instant Delivery' : 'Manual Delivery'}
                            </span>
                        </div>
                    </div>

                    {/* Right: Purchase Card */}
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">{product.title}</h1>
                        <div className="flex items-center gap-3 mb-4">
                            <button
                                type="button"
                                onClick={handleScrollToReviews}
                                className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-amber-400 transition-colors"
                            >
                                <StarIcon className="w-4 h-4 text-amber-400 fill-amber-400" />
                                {Number(product.averageRating || 0).toFixed(1)} out of 5
                            </button>
                            <span className="text-gray-600">|</span>
                            <span className="text-sm text-gray-500">({product.totalReviews || 0} {product.totalReviews === 1 ? 'review' : 'reviews'})</span>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-card/50 p-6 mb-6">
                            <div className="mb-4">
                                <span className="text-3xl sm:text-4xl font-bold text-accent-cyan">
                                    {convertPrice(currentPrice)}
                                </span>
                            </div>

                            <p className="text-gray-400 text-sm mb-6 line-clamp-2">
                                {product.description
                                    ? product.description.split('\n')[0].slice(0, 120) + (product.description.length > 120 ? '...' : '')
                                    : `${product.title} – Digital product available for instant delivery.`}
                            </p>

                            {/* Variant Selector */}
                            {product.variants && product.variants.length > 0 && (
                                <div className="mb-5">
                                    <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Select Plan</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {product.variants.map((v) => (
                                            <button
                                                key={v.id}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedVariant(v)
                                                    setQuantity(1)
                                                }}
                                                className={`text-left p-3 rounded-lg border transition-all ${
                                                    selectedVariant?.id === v.id
                                                        ? 'border-accent-cyan/60 bg-accent-cyan/10'
                                                        : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                                                }`}
                                            >
                                                <p className={`text-sm font-semibold ${selectedVariant?.id === v.id ? 'text-white' : 'text-gray-300'}`}>
                                                    {v.variantName}
                                                </p>
                                                <p className="text-xs text-gray-500 mt-0.5">{convertPrice(Number(v.price))} • {v.stock} in stock</p>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center gap-4 mb-5">
                                <div className="inline-flex items-center rounded-lg border border-white/10 overflow-hidden">
                                    <button
                                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                        disabled={quantity <= 1}
                                        className="px-4 py-2.5 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        -
                                    </button>
                                    <span className="px-5 py-2.5 min-w-[48px] text-center font-medium border-x border-white/10">{quantity}</span>
                                    <button
                                        onClick={() => setQuantity(Math.min(currentStock, quantity + 1))}
                                        disabled={quantity >= currentStock}
                                        className="px-4 py-2.5 bg-white/5 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        +
                                    </button>
                                </div>
                                <span className="text-sm text-gray-500">{currentStock} available</span>
                            </div>

                            <button
                                onClick={handleAddToCart}
                                disabled={currentStock === 0 || addingToCart}
                                className="w-full py-4 bg-accent-cyan hover:bg-accent-cyan/90 rounded-xl font-semibold text-lg text-black transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {addingToCart ? <InlineSpinner className="text-black" /> : <ShoppingCartIcon className="w-6 h-6" />}
                                {addingToCart ? 'Adding...' : `Add to cart • ${convertPrice(totalPrice)}`}
                            </button>
                        </div>

                        {/* Trust Badges - Digital License style */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                            <div className="flex items-center gap-2 text-sm text-gray-400">
                                <ClockIcon className="w-5 h-5 text-accent-cyan shrink-0" />
                                <span>{product.deliveryText || 'Instant digital delivery'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-400">
                                <ShieldCheckIcon className="w-5 h-5 text-accent-cyan shrink-0" />
                                <span>{warrantyText}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-400">
                                <DocumentCheckIcon className="w-5 h-5 text-accent-cyan shrink-0" />
                                <span>Genuine Product</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-400 col-span-2 sm:col-span-1">
                                <BuildingStorefrontIcon className="w-5 h-5 text-accent-cyan shrink-0" />
                                <Link href={`/sellers/${product.seller.id}`} prefetch={false} className="hover:text-accent-cyan transition-colors truncate">
                                    Sold by {product.seller.firstName} {product.seller.lastName}
                                </Link>
                            </div>
                        </div>

                        {/* Trust Bar - Free Shipping, Money Back, etc. */}
                        <div className="flex flex-wrap gap-4 sm:gap-6 py-4 border-y border-white/10 text-sm text-gray-500">
                            <span className="flex items-center gap-2">
                                <EyeIcon className="w-4 h-4 text-accent-cyan" />
                                Secure Checkout
                            </span>
                            <span className="flex items-center gap-2">
                                <CreditCardIcon className="w-4 h-4 text-accent-cyan" />
                                Buyer Protection
                            </span>
                            <span className="flex items-center gap-2">
                                <ShieldCheckIcon className="w-4 h-4 text-accent-cyan" />
                                24/7 Support
                            </span>
                        </div>
                    </div>
                </div>

                {/* Tabbed Content - Description, Specifications, Reviews */}
                <div className="mt-12">
                    <div className="flex gap-1 border-b border-white/10 mb-6">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                    setActiveTab(tab.id)
                                    if (tab.id === 'reviews') {
                                        setTimeout(() => document.getElementById('reviews-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
                                    }
                                }}
                                className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
                                    activeTab === tab.id
                                        ? 'border-accent-cyan text-accent-cyan'
                                        : 'border-transparent text-gray-500 hover:text-gray-300'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {activeTab === 'description' && (
                        <div className="prose prose-invert max-w-none">
                            <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                                {product.description || 'No description provided.'}
                            </p>
                        </div>
                    )}

                    {activeTab === 'specifications' && (
                        <div className="rounded-xl border border-white/10 bg-card/30 overflow-hidden">
                            <table className="w-full">
                                <tbody className="divide-y divide-white/10">
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-gray-500 w-1/3">Platform</td>
                                        <td className="px-6 py-4 font-medium">{product.category.name}</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-gray-500">Region</td>
                                        <td className="px-6 py-4 font-medium">{product.regionText || product.region || 'Global'}</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-gray-500">Delivery</td>
                                        <td className="px-6 py-4 font-medium">{product.deliveryText || 'Instant digital delivery'}</td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-4 text-sm text-gray-500">Type</td>
                                        <td className="px-6 py-4 font-medium">{product.deliveryType === 'AUTO' ? 'Instant / Auto' : 'Manual'}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    )}

                    {activeTab === 'reviews' && (
                        <div id="reviews-section">
                            <Reviews productId={product.id} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
