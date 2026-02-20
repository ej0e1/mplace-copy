import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { encrypt, decrypt, maskSecret } from '../utils/encryption'

const router = express.Router()

// Default gateway definitions
const DEFAULT_GATEWAYS = [
    { gatewayName: 'stripe', displayName: 'Stripe' },
    { gatewayName: 'toyyibpay', displayName: 'ToyyibPay' },
    { gatewayName: 'senangpay', displayName: 'SenangPay' },
]

// Credential field definitions per gateway
const GATEWAY_CREDENTIAL_FIELDS: Record<string, { key: string; label: string; secret: boolean }[]> = {
    stripe: [
        { key: 'publishableKey', label: 'Publishable Key', secret: false },
        { key: 'secretKey', label: 'Secret Key', secret: true },
    ],
    toyyibpay: [
        { key: 'secretKey', label: 'User Secret Key', secret: true },
        { key: 'categoryCode', label: 'Category Code', secret: false },
    ],
    senangpay: [
        { key: 'merchantId', label: 'Merchant ID', secret: false },
        { key: 'secretKey', label: 'Secret Key', secret: true },
        { key: 'returnUrl', label: 'Return URL', secret: false },
        { key: 'callbackUrl', label: 'Callback URL', secret: false },
    ],
}

const PUBLIC_KEY_MAP: Record<string, string> = {
    stripe: 'stripe',
    toyyibpay: 'toyyib',
    senangpay: 'senangpay',
}

function resolveStripePublishableKey(credentials: string | null): string {
    const envKey =
        process.env.STRIPE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
        ''
    if (envKey) return envKey

    const parsed = parseStoredCredentials(credentials)
    return parsed.publishableKey || ''
}

function parseStoredCredentials(credentials: string | null): Record<string, string> {
    if (!credentials) return {}

    try {
        const decrypted = JSON.parse(decrypt(credentials))
        if (decrypted && typeof decrypted === 'object') {
            return decrypted as Record<string, string>
        }
    } catch {
        // ignore and try plain JSON fallback
    }

    try {
        const parsed = JSON.parse(credentials)
        if (parsed && typeof parsed === 'object') {
            return parsed as Record<string, string>
        }
    } catch {
        // ignore
    }

    return {}
}

// Helper: ensure all 3 gateways exist in DB
async function ensureGatewayRows() {
    for (const gw of DEFAULT_GATEWAYS) {
        await prisma.paymentGatewayConfig.upsert({
            where: { gatewayName: gw.gatewayName },
            update: {},
            create: {
                gatewayName: gw.gatewayName,
                displayName: gw.displayName,
                enabled: false,
                environment: 'sandbox',
            },
        })
    }
}

// Helper: mask credentials for API response
function maskCredentials(gatewayName: string, encryptedCreds: string | null): Record<string, string> {
    const fields = GATEWAY_CREDENTIAL_FIELDS[gatewayName] || []
    const result: Record<string, string> = {}

    if (!encryptedCreds) {
        for (const field of fields) {
            result[field.key] = ''
        }
        return result
    }

    const decrypted = parseStoredCredentials(encryptedCreds)
    for (const field of fields) {
        const value = decrypted[field.key] || ''
        result[field.key] = field.secret && value ? maskSecret(value) : value
    }

    return result
}

// ─── PUBLIC: Get enabled gateways (for checkout) ────────────────────────────

router.get('/enabled', async (req, res) => {
    try {
        const gateways = await prisma.paymentGatewayConfig.findMany({
            where: { enabled: true },
            select: {
                gatewayName: true,
                displayName: true,
            },
        })

        res.json(gateways)
    } catch (error) {
        console.error('Get enabled gateways error:', error)
        res.status(500).json({ error: 'Failed to fetch enabled gateways' })
    }
})

// ─── PUBLIC: Gateway availability for checkout/wallet UIs ───────────────────

router.get('/', async (_req, res) => {
    try {
        await ensureGatewayRows()
        const gateways = await prisma.paymentGatewayConfig.findMany({
            orderBy: { createdAt: 'asc' },
            select: {
                gatewayName: true,
                displayName: true,
                enabled: true,
                credentials: true,
            },
        })

        const validNames = DEFAULT_GATEWAYS.map(g => g.gatewayName)
        const filtered = gateways.filter(gw => validNames.includes(gw.gatewayName))

        res.json(
            filtered.map((gw) => {
                if (gw.gatewayName === 'stripe') {
                    const publishableKey = resolveStripePublishableKey(gw.credentials)
                    const hasServerSecret = Boolean(process.env.STRIPE_SECRET_KEY)
                    return {
                        key: PUBLIC_KEY_MAP[gw.gatewayName] || gw.gatewayName,
                        label: gw.displayName,
                        // Keep admin toggle behavior, but allow env-configured Stripe to recover from disabled DB rows.
                        enabled: gw.enabled || (hasServerSecret && Boolean(publishableKey)),
                        publishableKey,
                    }
                }

                return {
                    key: PUBLIC_KEY_MAP[gw.gatewayName] || gw.gatewayName,
                    label: gw.displayName,
                    enabled: gw.enabled,
                }
            })
        )
    } catch (error) {
        console.error('Get public gateways error:', error)
        res.status(500).json({ error: 'Failed to fetch gateways' })
    }
})

// ─── ADMIN: List all gateways with masked credentials ───────────────────────

router.get('/admin', authenticate, requireAdmin, async (req: AuthRequest, res) => {
    try {
        await ensureGatewayRows()

        const gateways = await prisma.paymentGatewayConfig.findMany({
            orderBy: { createdAt: 'asc' },
        })

        const validNames = DEFAULT_GATEWAYS.map(g => g.gatewayName)
        const filtered = gateways.filter(gw => validNames.includes(gw.gatewayName))

        const result = filtered.map((gw) => ({
            id: gw.id,
            gatewayName: gw.gatewayName,
            displayName: gw.displayName,
            enabled: gw.enabled,
            environment: gw.environment,
            credentials: maskCredentials(gw.gatewayName, gw.credentials),
            credentialFields: GATEWAY_CREDENTIAL_FIELDS[gw.gatewayName] || [],
        }))

        res.json(result)
    } catch (error) {
        console.error('Get gateways error:', error)
        res.status(500).json({ error: 'Failed to fetch gateways' })
    }
})

// ─── ADMIN: Update a gateway ────────────────────────────────────────────────

router.put(
    '/:name',
    authenticate,
    requireAdmin,
    sanitizeInput,
    [
        body('enabled').optional().isBoolean(),
        body('environment').optional().isIn(['sandbox', 'production']),
        body('credentials').optional().isObject(),
    ],
    async (req: AuthRequest, res) => {
        try {
            const errors = validationResult(req)
            if (!errors.isEmpty()) {
                return res.status(400).json({ errors: errors.array() })
            }

            const { name } = req.params
            const validNames = DEFAULT_GATEWAYS.map((g) => g.gatewayName)
            if (!validNames.includes(name)) {
                return res.status(400).json({ error: 'Invalid gateway name' })
            }

            const existing = await prisma.paymentGatewayConfig.findUnique({
                where: { gatewayName: name },
            })

            if (!existing) {
                return res.status(404).json({ error: 'Gateway not found' })
            }

            const updateData: any = {}

            if (req.body.enabled !== undefined) {
                updateData.enabled = req.body.enabled
            }

            if (req.body.environment !== undefined) {
                updateData.environment = req.body.environment
            }

            if (req.body.credentials) {
                // Merge new credentials with existing ones
                // Only update fields that have non-empty values and aren't masked
                let existingCreds: Record<string, string> = parseStoredCredentials(existing.credentials)

                const newCreds = req.body.credentials
                const fields = GATEWAY_CREDENTIAL_FIELDS[name] || []

                for (const field of fields) {
                    const newValue = newCreds[field.key]
                    if (newValue !== undefined && newValue !== '' && !newValue.startsWith('****')) {
                        existingCreds[field.key] = newValue
                    }
                }

                updateData.credentials = encrypt(JSON.stringify(existingCreds))
            }

            const updated = await prisma.paymentGatewayConfig.update({
                where: { gatewayName: name },
                data: updateData,
            })

            res.json({
                id: updated.id,
                gatewayName: updated.gatewayName,
                displayName: updated.displayName,
                enabled: updated.enabled,
                environment: updated.environment,
                credentials: maskCredentials(updated.gatewayName, updated.credentials),
                credentialFields: GATEWAY_CREDENTIAL_FIELDS[name] || [],
            })
        } catch (error) {
            console.error('Update gateway error:', error)
            res.status(500).json({ error: 'Failed to update gateway' })
        }
    }
)

export default router
