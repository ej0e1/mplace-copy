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

const CACHE_TTL_MS = 5 * 60 * 1000
const PUBLIC_CONFIG_UPDATE_KEY = 'public-config-updated-at'

let cachedConfig: PublicConfig | null = null
let cachedAt = 0
let inflightConfigPromise: Promise<PublicConfig> | null = null
let knownUpdateToken: string | null = null

function getStorageUpdateToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(PUBLIC_CONFIG_UPDATE_KEY)
  } catch {
    return null
  }
}

function syncInvalidationFromStorage() {
  const storageToken = getStorageUpdateToken()
  if (storageToken !== knownUpdateToken) {
    knownUpdateToken = storageToken
    cachedConfig = null
    cachedAt = 0
    inflightConfigPromise = null
  }
}

export async function fetchPublicConfig(force = false): Promise<PublicConfig> {
  syncInvalidationFromStorage()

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
  syncInvalidationFromStorage()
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

  if (typeof window === 'undefined') return

  const token = String(Date.now())
  knownUpdateToken = token
  if (broadcast) {
    try {
      localStorage.setItem(PUBLIC_CONFIG_UPDATE_KEY, token)
    } catch {
      // Ignore storage write issues.
    }
  }
}
