import type { MetadataRoute } from 'next'
import { getApiBaseUrl, getSiteUrl } from '@/src/lib/seo'

interface ProductEntry {
  id: string
  slug?: string
  seller?: {
    id: string
  }
  updatedAt?: string
}

async function fetchProducts(): Promise<ProductEntry[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/products`, {
      next: { revalidate: 300 },
    })

    if (!res.ok) {
      return []
    }

    return (await res.json()) as ProductEntry[]
  } catch {
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl()
  const products = await fetchProducts()

  const productUrls: MetadataRoute.Sitemap = products.map((product) => ({
    url: `${siteUrl}/products/${product.slug || product.id}`,
    lastModified: product.updatedAt ? new Date(product.updatedAt) : new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  }))

  const sellerIds = Array.from(new Set(products.map((product) => product.seller?.id).filter(Boolean))) as string[]
  const sellerUrls: MetadataRoute.Sitemap = sellerIds.map((sellerId) => ({
    url: `${siteUrl}/sellers/${sellerId}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.7,
  }))

  return [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'hourly',
      priority: 1,
    },
    ...productUrls,
    ...sellerUrls,
  ]
}
