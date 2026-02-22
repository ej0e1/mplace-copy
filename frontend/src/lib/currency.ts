function normalizeCurrencyCode(currencyCode: string): string {
  return (currencyCode || '').toUpperCase().trim()
}

export function getCurrencySymbol(currencyCode: string): string {
  const code = normalizeCurrencyCode(currencyCode)
  if (!code) return ''

  try {
    const parts = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      currencyDisplay: 'symbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).formatToParts(0)

    return parts.find((part) => part.type === 'currency')?.value || code
  } catch {
    return code
  }
}

export function formatCurrency(amount: number | string, currencyCode: string): string {
  const code = normalizeCurrencyCode(currencyCode)
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount
  if (!Number.isFinite(numAmount)) return '0.00'

  if (!code) return numAmount.toFixed(2)

  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numAmount)
  } catch {
    return `${code} ${numAmount.toFixed(2)}`
  }
}

export function getCurrencyName(currencyCode: string): string {
  const code = normalizeCurrencyCode(currencyCode)
  if (!code) return 'Currency'

  try {
    const displayNames = new Intl.DisplayNames(undefined, { type: 'currency' })
    return displayNames.of(code) || code
  } catch {
    return code
  }
}
