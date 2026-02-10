// Exchange rate utility using exchangerate-api.com (free tier)
// Alternative: You can use other APIs like Fixer.io, CurrencyAPI, etc.

interface ExchangeRates {
  [key: string]: number
}

let cachedRates: ExchangeRates | null = null
let lastFetchTime: number = 0
const CACHE_DURATION = 60 * 60 * 1000 // 1 hour cache

// Hardcoded fallback rates (approximate, USD-based) so conversion always works
// even when the external API is unreachable. Updated periodically.
const FALLBACK_RATES: ExchangeRates = {
  USD: 1,
  MYR: 4.47,
  SGD: 1.34,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 149.50,
  AUD: 1.53,
  CAD: 1.36,
  CNY: 7.24,
  HKD: 7.82,
  INR: 83.10,
  THB: 35.60,
  IDR: 15700,
  PHP: 56.20,
  KRW: 1330,
  VND: 24500,
  TWD: 31.50,
  BRL: 4.97,
  NZD: 1.63,
}

export async function getExchangeRates(): Promise<ExchangeRates> {
  const now = Date.now()

  // Return cached rates if still valid
  if (cachedRates && (now - lastFetchTime) < CACHE_DURATION) {
    return cachedRates
  }

  try {
    // Using exchangerate-api.com free tier (no API key needed for basic usage)
    // For production, consider using a paid API with API key for better reliability
    const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD', {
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

    // Fallback: return hardcoded approximate rates so conversion always works
    console.warn('Using hardcoded fallback exchange rates')
    return FALLBACK_RATES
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

  // Convert to USD first (base currency)
  let amountInUSD: number
  if (fromCurrency === 'USD') {
    amountInUSD = amount
  } else {
    const fromRate = rates[fromCurrency]
    if (!fromRate) {
      console.warn(`Exchange rate not found for ${fromCurrency}, using original amount`)
      return amount
    }
    amountInUSD = amount / fromRate
  }

  // Convert from USD to target currency
  if (toCurrency === 'USD') {
    return amountInUSD
  } else {
    const toRate = rates[toCurrency]
    if (!toRate) {
      console.warn(`Exchange rate not found for ${toCurrency}, using original amount`)
      return amount
    }
    return amountInUSD * toRate
  }
}

/**
 * Normalizes an amount from a given currency to USD (the base storage currency).
 */
export async function normalizeToUSD(amount: number, fromCurrency: string): Promise<number> {
  if (fromCurrency === 'USD') return amount
  const rates = await getExchangeRates()
  const rate = rates[fromCurrency]
  if (!rate) {
    console.warn(`Exchange rate for ${fromCurrency} not found, using raw amount`)
    return amount
  }
  // Return precise float. DB Decimal(16, 8) will handle the storage precision.
  return amount / rate
}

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
 * Converts a USD amount to the target currency and returns the smallest unit for Stripe.
 * Handles zero-decimal currencies (e.g. JPY, KRW) where 1 unit = 1 whole currency unit.
 */
export async function convertForStripe(amountInUSD: number, targetCurrency: string): Promise<number> {
  const converted = await convertCurrency(amountInUSD, 'USD', targetCurrency)
  if (ZERO_DECIMAL_CURRENCIES.has(targetCurrency.toUpperCase())) {
    return Math.round(converted) // e.g. ¥500 → 500
  }
  return Math.round(converted * 100) // e.g. $5.00 → 500
}
