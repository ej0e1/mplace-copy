import type { Metadata } from 'next'
import { buildAbsoluteUrl, getApiBaseUrl, getSiteName, truncateDescription } from '@/src/lib/seo'

interface SellerSeoResponse {
  seller: {
    id: string
    firstName: string
    lastName: string
    averageRating?: number
    reviewCount?: number
    totalSales?: number
  }
}

async function fetchSeller(identifier: string): Promise<SellerSeoResponse | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/seller/profile/${encodeURIComponent(identifier)}`, {
      next: { revalidate: 120 },
    })

    if (!res.ok) {
      return null
    }

    return (await res.json()) as SellerSeoResponse
  } catch {
    return null
  }
}

export async function generateMetadata({
  params,
}: {
  params: { id: string }
}): Promise<Metadata> {
  const data = await fetchSeller(params.id)
  const siteName = getSiteName()

  if (!data?.seller) {
    const title = `Seller Not Found - ${siteName}`
    return {
      title,
      description: 'Seller profile not found.',
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const sellerName = `${data.seller.firstName} ${data.seller.lastName}`.trim()
  const title = `${sellerName} - Seller Profile | ${siteName}`
  const description = truncateDescription(
    `${sellerName} on ${siteName}. ${data.seller.totalSales || 0} sales and rating ${Number(data.seller.averageRating || 0).toFixed(1)}.`
  )
  const canonicalUrl = buildAbsoluteUrl(`/sellers/${data.seller.id}`)

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: [buildAbsoluteUrl('/favicon.ico')],
      type: 'profile',
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  }
}

export default async function SellerLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { id: string }
}) {
  const data = await fetchSeller(params.id)

  if (!data?.seller) {
    return children
  }

  const sellerName = `${data.seller.firstName} ${data.seller.lastName}`.trim()
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: sellerName,
    url: buildAbsoluteUrl(`/sellers/${data.seller.id}`),
  }

  const reviewCount = Number(data.seller.reviewCount || 0)
  if (reviewCount > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(data.seller.averageRating || 0).toFixed(1),
      reviewCount: String(reviewCount),
    }
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      {children}
    </>
  )
}
