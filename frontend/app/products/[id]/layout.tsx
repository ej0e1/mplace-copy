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
}: {
  children: React.ReactNode
}) {
  return children
}
