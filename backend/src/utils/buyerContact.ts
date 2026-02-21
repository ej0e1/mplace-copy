const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const E164_REGEX = /^\+[1-9]\d{7,14}$/

export interface BuyerContactInput {
  buyerContactEmail?: string
  buyerWhatsapp?: string
}

export function normalizeBuyerContact(input: BuyerContactInput) {
  const buyerContactEmail = typeof input.buyerContactEmail === 'string'
    ? input.buyerContactEmail.trim()
    : ''
  const buyerWhatsapp = typeof input.buyerWhatsapp === 'string'
    ? input.buyerWhatsapp.trim()
    : ''

  return {
    buyerContactEmail: buyerContactEmail || null,
    buyerWhatsapp: buyerWhatsapp || null,
  }
}

export function validateBuyerContactFormat(input: BuyerContactInput) {
  const { buyerContactEmail, buyerWhatsapp } = normalizeBuyerContact(input)

  if (buyerContactEmail && !EMAIL_REGEX.test(buyerContactEmail)) {
    throw new Error('Please enter a valid email address')
  }

  if (buyerWhatsapp && !E164_REGEX.test(buyerWhatsapp)) {
    throw new Error('WhatsApp number must be in E.164 format (example: +60123456789)')
  }
}

export function validateBuyerContactRequirements(params: {
  requireEmail: boolean
  requireWhatsapp: boolean
  buyerContactEmail?: string
  buyerWhatsapp?: string
}) {
  const { buyerContactEmail, buyerWhatsapp } = normalizeBuyerContact(params)

  if (params.requireEmail && !buyerContactEmail) {
    throw new Error('This seller requires your email to complete checkout')
  }

  if (params.requireWhatsapp && !buyerWhatsapp) {
    throw new Error('This seller requires your WhatsApp number to complete checkout')
  }

  validateBuyerContactFormat({ buyerContactEmail: buyerContactEmail || undefined, buyerWhatsapp: buyerWhatsapp || undefined })
}

export function getRequirementFlagsFromProducts(products: Array<{ requireEmail?: boolean; requireWhatsapp?: boolean }>) {
  return {
    requireEmail: products.some((product) => !!product.requireEmail),
    requireWhatsapp: products.some((product) => !!product.requireWhatsapp),
  }
}

export function getRequirementFlagsByTiming(
  products: Array<{ requireEmail?: boolean; requireWhatsapp?: boolean; requireContactAfterPayment?: boolean }>
) {
  const before = {
    requireEmail: false,
    requireWhatsapp: false,
  }
  const after = {
    requireEmail: false,
    requireWhatsapp: false,
  }

  for (const product of products) {
    const bucket = product.requireContactAfterPayment ? after : before
    if (product.requireEmail) bucket.requireEmail = true
    if (product.requireWhatsapp) bucket.requireWhatsapp = true
  }

  return { before, after }
}
