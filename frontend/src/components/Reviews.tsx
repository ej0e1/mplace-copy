'use client'

import { useEffect, useRef, useState } from 'react'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import { StarIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'

interface ProductReview {
    id: string
    rating: number
    reviewText?: string | null
    createdAt: string
    buyerName: string
    verifiedPurchase: boolean
}

interface ReviewsProps {
    productId: string
}

export default function Reviews({ productId }: ReviewsProps) {
    const [reviews, setReviews] = useState<ProductReview[]>([])
    const [loading, setLoading] = useState(true)
    const [reviewsPage, setReviewsPage] = useState(1)
    const [reviewsTotalPages, setReviewsTotalPages] = useState(1)
    const fetchedRef = useRef(false)

    const fetchReviews = async (page = 1) => {
        if (!productId) return
        setLoading(true)
        try {
            const res = await api.get(`/products/${productId}/reviews`, {
                params: { page, limit: 3 },
            })
            const incoming = (res.data?.reviews || []) as ProductReview[]
            const currentPage = Number(res.data?.currentPage || page)
            const totalPages = Number(res.data?.totalPages || 1)

            setReviews(incoming)
            setReviewsPage(currentPage)
            setReviewsTotalPages(totalPages)
        } catch (error) {
            console.error('Failed to fetch product reviews:', error)
            setReviews([])
            setReviewsTotalPages(1)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (fetchedRef.current) return
        fetchedRef.current = true
        fetchReviews()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const handleReviewPageChange = (page: number) => {
        fetchReviews(page)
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

    return (
        <div className="mt-10">
            <div className="flex items-center gap-2 mb-6">
                <StarIcon className="w-5 h-5 text-accent-cyan" />
                <h2 className="text-xl font-bold text-white">Latest Reviews</h2>
            </div>

            <div className="bg-card rounded-xl border border-card-border p-6">
                {loading ? (
                    <div className="space-y-4">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="rounded-xl border border-card-border bg-background/40 p-4 animate-pulse">
                                <div className="flex gap-0.5 mb-2">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <div key={star} className="w-4 h-4 bg-white/10 rounded-sm" />
                                    ))}
                                </div>
                                <div className="h-4 bg-white/10 rounded w-1/4 mb-3"></div>
                                <div className="h-4 bg-white/10 rounded w-full mb-3"></div>
                                <div className="h-6 bg-white/10 rounded w-24"></div>
                            </div>
                        ))}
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
                                <p className="text-sm text-gray-200 mb-3 break-words">{review.reviewText?.trim() || 'No comment provided.'}</p>
                                <span className="inline-flex items-center rounded-md border border-green-500/30 bg-green-500/10 px-2 py-1 text-xs text-green-400">
                                    Verified Purchase
                                </span>
                            </div>
                        ))}
                    </div>
                )}

                {!loading && reviewsTotalPages > 1 && (
                    <div className="mt-6 flex items-center justify-center gap-2">
                        {Array.from({ length: reviewsTotalPages }, (_, idx) => idx + 1).map((pageNum) => {
                            const isActive = pageNum === reviewsPage
                            return (
                                <button
                                    key={pageNum}
                                    type="button"
                                    onClick={() => handleReviewPageChange(pageNum)}
                                    className={`min-w-[44px] min-h-[44px] flex items-center justify-center px-3 rounded-lg border text-sm transition-colors ${isActive
                                            ? 'bg-accent-cyan text-black border-accent-cyan'
                                            : 'bg-card text-gray-200 border-card-border hover:bg-white/10 hover:border-gray-500'
                                        }`}
                                >
                                    {pageNum}
                                </button>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}
