// Exchange rate utility using exchangerate-api.com (free tier)
// Alternative: You can use other APIs like Fixer.io, CurrencyAPI, etc.

interface ExchangeRates {
  [key: string]: number
}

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
    const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD')
    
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
    
    // Fallback: return empty rates (will show original prices)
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
