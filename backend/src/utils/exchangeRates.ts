// Exchange rate utility using exchangerate-api.com (free tier)
// Alternative: You can use other APIs like Fixer.io, CurrencyAPI, etc.

interface ExchangeRates {
  [key: string]: number
}

const BASE_CURRENCY = (process.env.EXCHANGE_BASE_CURRENCY || process.env.CURRENCY_BASE || 'MYR').toUpperCase()

let cachedRates: ExchangeRates | null = null
let lastFetchTime: number = 0
const CACHE_DURATION = 60 * 60 * 1000 // 1 hour cache

export async function getExchangeRates(): Promise<ExchangeRates> {
  const now = Date.now()

  // Return cached rates if still valid
  if (cachedRates && (now - lastFetchTime) < CACHE_DURATION) {
    return cachedRates
  }

  try {
    // Using exchangerate-api.com free tier (no API key needed for basic usage)
    // For production, consider using a paid API with API key for better reliability
    const response = await fetch(`https://api.exchangerate-api.com/v4/latest/${encodeURIComponent(BASE_CURRENCY)}`, {
      signal: AbortSignal.timeout(5000)
    })

    if (!response.ok) {
      throw new Error('Failed to fetch exchange rates')
    }

    const data = await response.json() as { rates: ExchangeRates }

    // Cache the rates
    cachedRates = data.rates
    lastFetchTime = now

    return cachedRates
  } catch (error) {
    console.error('Error fetching exchange rates:', error)

    // Return cached rates if available, even if expired
    if (cachedRates) {
      console.warn('Using stale exchange rates due to fetch error')
      return cachedRates
    }

    // No hardcoded fallback rates: return empty map so callers can fail safely.
    console.warn('No exchange rates available')
    return {}
  }
}

export async function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): Promise<number> {
  if (fromCurrency === toCurrency) {
    return amount
  }

  const rates = await getExchangeRates()

  // If rates are not available, return original amount
  if (!rates || Object.keys(rates).length === 0) {
    return amount
  }

  // Convert to configured base currency first.
  let amountInBase: number
  if (fromCurrency.toUpperCase() === BASE_CURRENCY) {
    amountInBase = amount
  } else {
    const fromRate = rates[fromCurrency.toUpperCase()]
    if (!fromRate) {
      console.warn(`Exchange rate not found for ${fromCurrency}, using original amount`)
      return amount
    }
    amountInBase = amount / fromRate
  }

  // Convert from configured base currency to target.
  if (toCurrency.toUpperCase() === BASE_CURRENCY) {
    return amountInBase
  } else {
    const toRate = rates[toCurrency.toUpperCase()]
    if (!toRate) {
      console.warn(`Exchange rate not found for ${toCurrency}, using original amount`)
      return amount
    }
    return amountInBase * toRate
  }
}

/**
 * Normalizes an amount from a given currency to the configured base storage currency.
 */
export async function normalizeToBase(amount: number, fromCurrency: string): Promise<number> {
  if (fromCurrency.toUpperCase() === BASE_CURRENCY) return amount
  const rates = await getExchangeRates()
  const rate = rates[fromCurrency.toUpperCase()]
  if (!rate) {
    console.warn(`Exchange rate for ${fromCurrency} not found, using raw amount`)
    return amount
  }
  // Return precise float. DB Decimal(16, 8) handles storage precision.
  return amount / rate
}

// Backward-compatible alias. Prefer normalizeToBase in new code.
export const normalizeToUSD = normalizeToBase

// Stripe zero-decimal currencies: amount is in whole units, no cents
const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
])

/**
 * Converts a display-currency amount to its smallest unit for Stripe.
 * Handles zero-decimal currencies (e.g. JPY, KRW).
 */
export function toSmallestUnit(amount: number, currency: string): number {
  if (ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase())) {
    return Math.round(amount)
  }
  return Math.round(amount * 100)
}

/**
 * Converts Stripe's smallest-unit amount back to a normal currency amount.
 * Handles zero-decimal currencies.
 */
export function fromSmallestUnit(smallestUnitAmount: number, currency: string): number {
  if (ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase())) {
    return smallestUnitAmount
  }
  return smallestUnitAmount / 100
}

/**
 * Converts a base-currency amount to the target currency and returns the smallest unit for Stripe.
 * Handles zero-decimal currencies (e.g. JPY, KRW) where 1 unit = 1 whole currency unit.
 */
export async function convertForStripe(amountInBaseCurrency: number, targetCurrency: string): Promise<number> {
  const converted = await convertCurrency(amountInBaseCurrency, BASE_CURRENCY, targetCurrency)
  if (ZERO_DECIMAL_CURRENCIES.has(targetCurrency.toUpperCase())) {
    return Math.round(converted) // e.g. ¥500 → 500
  }
  return Math.round(converted * 100) // e.g. $5.00 → 500
}
