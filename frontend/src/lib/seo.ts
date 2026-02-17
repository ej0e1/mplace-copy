const FALLBACK_SITE_URL = 'https://yonko.my'
const FALLBACK_SITE_NAME = 'Digital Marketplace'

export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_FRONTEND_URL ||
    process.env.FRONTEND_URL ||
    FALLBACK_SITE_URL
  ).replace(/\/$/, '')
}

export function getSiteName(): string {
  return process.env.NEXT_PUBLIC_SITE_NAME || FALLBACK_SITE_NAME
}

export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/$/, '')
}

export function truncateDescription(input?: string | null, max = 160): string {
  if (!input || !input.trim()) {
    return 'Buy and sell digital products securely on Digital Marketplace.'
  }

  const compact = input.replace(/\s+/g, ' ').trim()
  if (compact.length <= max) {
    return compact
  }

  return `${compact.slice(0, max - 1).trimEnd()}…`
}

export function buildAbsoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path
  }

  return `${getSiteUrl()}${path.startsWith('/') ? path : `/${path}`}`
}
