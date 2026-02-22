import api from '@/src/lib/api'

export interface PublicConfig {
  defaultCurrency?: string
  exchangeRates?: Record<string, number>
  announcement?: {
    enabled?: boolean
    text?: string
    link?: string
    icon?: string
    backgroundColor?: string
    textColor?: string
    fontSize?: string
    fontWeight?: string
  } | null
  termsContent?: string
  privacyContent?: string
  termsVersion?: string
  privacyVersion?: string
}

let inflightConfigPromise: Promise<PublicConfig> | null = null

export async function fetchPublicConfig(force = false): Promise<PublicConfig> {
  if (!force && inflightConfigPromise) {
    return inflightConfigPromise
  }

  inflightConfigPromise = api
    .get('/config/public')
    .then((res) => {
      return (res.data || {}) as PublicConfig
    })
    .finally(() => {
      inflightConfigPromise = null
    })

  return inflightConfigPromise
}

export function getCachedPublicConfig(): PublicConfig | null {
  return null
}

export function primePublicConfigCache(config: PublicConfig | null): void {
  // Config is no longer cached in memory to ensure fresh currency data
}

export function invalidatePublicConfigCache(broadcast = false): void {
  inflightConfigPromise = null

  if (typeof window !== 'undefined' && broadcast) {
    window.dispatchEvent(new CustomEvent('public-config:updated'))
  }
}
