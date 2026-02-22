'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ShoppingBagIcon, EyeIcon, StarIcon } from '@heroicons/react/24/outline'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'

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

export default function ProductCard({ product }: { product: Product }) {
    const router = useRouter()
    const { addItem } = useCartStore()
    const { openDrawer } = useCartDrawer()
    const { user } = useAuthStore()
    const { convertPrice } = useCurrencyStore()

    const handleAddToCart = (e: React.MouseEvent) => {
        e.stopPropagation()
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

    const isLowStock = product.stock > 0 && product.stock < 10

    const productPath = `/products/${product.slug || product.id}`

    return (
        <Link
            href={productPath}
            className="glass-hover rounded-xl overflow-hidden group cursor-pointer relative flex h-[160px] flex-col border border-card-border/60 bg-card/40 backdrop-blur-sm"
            onMouseEnter={() => router.prefetch(productPath)}
        >
            <div className="flex h-full flex-col p-3">
                {/* Top Row: Image + Title + Price */}
                <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-gray-900 to-gray-800 border border-white/5">
                        {product.imageUrl ? (
                            <Image
                                src={product.imageUrl}
                                alt={product.title}
                                width={36}
                                height={36}
                                loading="lazy"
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
                    <div className="shrink-0">
                        <span className="text-base font-bold text-accent-cyan whitespace-nowrap">
                            {convertPrice(Number(product.price))}
                        </span>
                    </div>
                </div>

                {/* Category */}
                <div className="mt-2 flex items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold px-2 py-0.5 bg-white/5 rounded border border-white/5">
                        {product.category.name}
                    </span>
                </div>

                {/* Seller and Rating */}
                <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                    <span className="truncate max-w-[100px]">
                        by{' '}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                router.push(`/sellers/${product.seller.id}`)
                            }}
                            className={`transition-colors truncate bg-transparent border-none p-0 cursor-pointer text-inherit font-inherit ${product.seller.isAdmin
                                ? 'text-amber-400 font-semibold'
                                : 'hover:text-accent-cyan'
                                }`}
                        >
                            {product.seller.firstName}
                        </button>
                    </span>
                    <div className="flex items-center gap-1 text-gray-400 shrink-0">
                        <StarIcon className="w-3.5 h-3.5 text-accent-yellow fill-accent-yellow" />
                        <span className="text-[11px]">{Number(product.averageRating || 0).toFixed(1)}</span>
                    </div>
                </div>

                {/* Bottom Row: Stock + Add Button */}
                <div className="mt-auto flex items-center justify-between text-xs pt-2 border-t border-white/5">
                    <div className={`flex items-center gap-1.5 font-medium ${isLowStock ? 'text-accent-yellow' : 'text-gray-400'}`}>
                        <EyeIcon className="w-3.5 h-3.5" />
                        <span className="text-[11px]">{product.stock} in stock</span>
                    </div>
                    <button
                        onClick={(e) => {
                            e.preventDefault()
                            handleAddToCart(e)
                        }}
                        disabled={product.stock === 0 || !user}
                        className="bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed text-black font-semibold py-1.5 px-3 rounded-lg transition-all text-[11px] flex items-center justify-center gap-1.5 relative z-10"
                    >
                        <ShoppingBagIcon className="w-3.5 h-3.5" />
                        {product.stock === 0
                            ? 'Out'
                            : !user
                                ? 'Login'
                                : 'Add'}
                    </button>
                </div>
            </div>
        </Link>
    )
}
