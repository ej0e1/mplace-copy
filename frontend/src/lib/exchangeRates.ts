// Frontend exchange rate utility
// Uses backend API to get exchange rates and convert currencies

let cachedRates: { [key: string]: number } | null = null
let lastFetchTime: number = 0
const CACHE_DURATION = 60 * 60 * 1000 // 1 hour cache

export async function getExchangeRates(timeoutMs: number = 5000): Promise<{ [key: string]: number }> {
  const now = Date.now()

  // Return cached rates if still valid
  if (cachedRates && (now - lastFetchTime) < CACHE_DURATION) {
    return cachedRates
  }

  try {
    const api = (await import('./api')).default

    // Create a timeout promise
    const timeoutPromise = new Promise<{ data: { rates: { [key: string]: number } } }>((_, reject) => {
      setTimeout(() => reject(new Error('Exchange rate fetch timed out')), timeoutMs)
    })

    // Race the API call against the timeout
    const res = await Promise.race([
      api.get('/exchange/rates'),
      timeoutPromise
    ])

    const rates: { [key: string]: number } = res.data?.rates || {}

    // Validate rates
    if (Object.keys(rates).length === 0) {
      throw new Error('Received empty rates from API')
    }

    cachedRates = rates
    lastFetchTime = now

    return rates
  } catch (error) {
    console.warn('Error fetching exchange rates, using fallback:', error)

    // Return cached rates if available, even if expired
    if (cachedRates) {
      return cachedRates
    }

    // Fallback: return null to signal failure to the caller
    // The caller (store) should handle this by using its hardcoded fallbacks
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

  try {
    const api = (await import('./api')).default
    const res = await api.get('/exchange/convert', {
      params: {
        amount,
        from: fromCurrency,
        to: toCurrency,
      },
    })

    return res.data.converted
  } catch (error) {
    console.error('Error converting currency:', error)
    // Return original amount if conversion fails
    return amount
  }
}

// Batch convert multiple amounts
export async function convertCurrencies(
  amounts: { amount: number; from: string; to: string }[]
): Promise<number[]> {
  try {
    const rates = await getExchangeRates()

    return amounts.map(({ amount, from, to }) => {
      if (from === to) return amount
      if (!rates || Object.keys(rates).length === 0) return amount

      // Convert to USD first
      let amountInUSD: number
      if (from === 'USD') {
        amountInUSD = amount
      } else {
        const fromRate = rates[from]
        if (!fromRate) return amount
        amountInUSD = amount / fromRate
      }

      // Convert from USD to target
      if (to === 'USD') {
        return amountInUSD
      } else {
        const toRate = rates[to]
        if (!toRate) return amount
        return amountInUSD * toRate
      }
    })
  } catch (error) {
    console.error('Error batch converting currencies:', error)
    return amounts.map(a => a.amount)
  }
}
