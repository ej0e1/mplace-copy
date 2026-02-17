import { prisma } from './prisma'
import { decrypt } from './encryption'

/**
 * Resolve gateway credentials from the database first, with env fallback.
 *
 * - Never writes to process.env.
 * - Never logs secret values.
 * - Returns a plain object of credential key-value pairs.
 */

// Env-var fallback mappings per gateway
const ENV_FALLBACKS: Record<string, Record<string, string | undefined>> = {
    stripe: {
        secretKey: process.env.STRIPE_SECRET_KEY,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    },
    toyyibpay: {
        secretKey: process.env.TOYYIBPAY_SECRET_KEY,
        categoryCode: process.env.TOYYIBPAY_CATEGORY_CODE,
    },
    senangpay: {
        merchantId: process.env.SENANGPAY_MERCHANT_ID,
        secretKey: process.env.SENANGPAY_SECRET_KEY,
        returnUrl: process.env.SENANGPAY_RETURN_URL,
        callbackUrl: process.env.SENANGPAY_CALLBACK_URL,
    },
}

export async function getGatewayCredentials(
    gatewayName: string
): Promise<Record<string, string>> {
    try {
        const config = await prisma.paymentGatewayConfig.findUnique({
            where: { gatewayName },
        })

        if (config?.credentials) {
            let decrypted: unknown
            try {
                decrypted = JSON.parse(decrypt(config.credentials))
            } catch {
                // Backward compatibility: older rows may contain plain JSON.
                decrypted = JSON.parse(config.credentials)
            }

            if (!decrypted || typeof decrypted !== 'object') {
                throw new Error('Invalid credential payload')
            }

            // Only use DB credentials if at least one key has a non-empty value
            const hasValues = Object.values(decrypted as Record<string, unknown>).some(
                (v) => typeof v === 'string' && v.length > 0
            )
            if (hasValues) {
                return decrypted as Record<string, string>
            }
        }
    } catch (err) {
        console.error(`[gatewayCredentials] Failed to read DB credentials for ${gatewayName}, falling back to env`, err)
    }

    // Fallback to env vars
    const fallback = ENV_FALLBACKS[gatewayName] || {}
    const result: Record<string, string> = {}
    for (const [key, value] of Object.entries(fallback)) {
        result[key] = value || ''
    }
    return result
}

/**
 * Get the environment setting (sandbox/production) for a gateway from the DB.
 * Falls back to 'sandbox' if not found.
 */
export async function getGatewayEnvironment(
    gatewayName: string
): Promise<string> {
    try {
        const config = await prisma.paymentGatewayConfig.findUnique({
            where: { gatewayName },
            select: { environment: true },
        })
        return config?.environment || 'sandbox'
    } catch {
        return 'sandbox'
    }
}
