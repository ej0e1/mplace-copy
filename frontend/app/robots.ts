import type { MetadataRoute } from 'next'
import { getSiteUrl } from '@/src/lib/seo'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl()

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/dashboard', '/orders', '/admin'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
