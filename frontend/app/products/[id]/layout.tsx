import type { Metadata } from 'next'
import { buildAbsoluteUrl, getApiBaseUrl, getSiteName, truncateDescription } from '@/src/lib/seo'

interface ProductSeoData {
  id: string
  slug: string
  title: string
  description?: string | null
  imageUrl?: string | null
  stock: number
  price: number | string
  averageRating?: number | string | null
  totalReviews?: number | null
  seller?: {
    firstName?: string
    lastName?: string
  }
}

async function fetchProduct(identifier: string): Promise<ProductSeoData | null> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/products/${encodeURIComponent(identifier)}`, {
      next: { revalidate: 120 },
    })

    if (!res.ok) {
      return null
    }

    return (await res.json()) as ProductSeoData
  } catch {
    return null
  }
}

export async function generateMetadata({
  params,
}: {
  params: { id: string }
}): Promise<Metadata> {
  const product = await fetchProduct(params.id)
  const siteName = getSiteName()

  if (!product) {
    const title = `Product Not Found - ${siteName}`
    return {
      title,
      description: 'This product is no longer available.',
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const title = `${product.title} - Buy Online at ${siteName}`
  const description = truncateDescription(product.description)
  const canonicalPath = `/products/${product.slug || product.id}`
  const canonicalUrl = buildAbsoluteUrl(canonicalPath)
  const imageUrl = buildAbsoluteUrl(product.imageUrl || '/favicon.ico')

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
      images: [imageUrl],
      type: 'website',
    },
    other: {
      'og:type': 'product',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  }
}

export default async function ProductLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { id: string }
}) {
  const product = await fetchProduct(params.id)

  if (!product) {
    return children
  }

  const sellerName = [product.seller?.firstName, product.seller?.lastName].filter(Boolean).join(' ').trim() || 'Marketplace Seller'
  const ratingValue = Number(product.averageRating || 0)
  const reviewCount = Number(product.totalReviews || 0)

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: [buildAbsoluteUrl(product.imageUrl || '/favicon.ico')],
    description: truncateDescription(product.description, 300),
    brand: {
      '@type': 'Brand',
      name: sellerName,
    },
    offers: {
      '@type': 'Offer',
      url: buildAbsoluteUrl(`/products/${product.slug || product.id}`),
      price: Number(product.price).toFixed(2),
      priceCurrency: 'MYR',
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  }

  if (reviewCount > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: ratingValue.toFixed(1),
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
