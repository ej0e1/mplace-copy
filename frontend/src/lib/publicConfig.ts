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

const CACHE_TTL_MS = 10 * 1000

let cachedConfig: PublicConfig | null = null
let cachedAt = 0
let inflightConfigPromise: Promise<PublicConfig> | null = null

export async function fetchPublicConfig(force = false): Promise<PublicConfig> {
  const now = Date.now()
  const isFresh = cachedConfig && now - cachedAt < CACHE_TTL_MS
  if (!force && isFresh) {
    return cachedConfig as PublicConfig
  }

  if (!force && inflightConfigPromise) {
    return inflightConfigPromise
  }

  inflightConfigPromise = api
    .get('/config/public')
    .then((res) => {
      cachedConfig = (res.data || {}) as PublicConfig
      cachedAt = Date.now()
      return cachedConfig
    })
    .catch((error) => {
      if (cachedConfig) {
        return cachedConfig
      }
      throw error
    })
    .finally(() => {
      inflightConfigPromise = null
    })

  return inflightConfigPromise
}

export function getCachedPublicConfig(): PublicConfig | null {
  return cachedConfig
}

export function primePublicConfigCache(config: PublicConfig | null): void {
  if (!config) return
  cachedConfig = config
  cachedAt = Date.now()
  inflightConfigPromise = null
}

export function invalidatePublicConfigCache(broadcast = false): void {
  cachedConfig = null
  cachedAt = 0
  inflightConfigPromise = null

  if (typeof window !== 'undefined' && broadcast) {
    window.dispatchEvent(new CustomEvent('public-config:updated'))
  }
}
