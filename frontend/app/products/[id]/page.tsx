import { getApiBaseUrl } from '@/src/lib/seo'
import ProductDetailClient from './ProductDetailClient'
import { Metadata } from 'next'
import { notFound } from 'next/navigation'

async function getProduct(id: string) {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/products/${id}`, {
      next: { revalidate: 60 }, // Cache 60s for faster prefetch & repeat visits
    })

    if (!res.ok) return null
    return res.json()
  } catch (error) {
    console.error('Failed to fetch product on server:', error)
    return null
  }
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const product = await getProduct(params.id)

  if (!product) {
    return {
      title: 'Product Not Found',
    }
  }

  return {
    title: product.title,
    description: product.description || `Buy ${product.title} on Digital Marketplace.`,
    openGraph: {
      images: product.imageUrl ? [{ url: product.imageUrl }] : [],
    },
  }
}

export default async function ProductDetailPage({ params }: { params: { id: string } }) {
  const product = await getProduct(params.id)

  if (!product) {
    notFound()
  }

  return <ProductDetailClient initialProduct={product} />
}
