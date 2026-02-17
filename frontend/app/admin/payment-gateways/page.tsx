'use client'

import { useEffect, useState } from 'react'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import {
    CreditCardIcon,
    BanknotesIcon,
    ShieldCheckIcon,
    EyeIcon,
    EyeSlashIcon,
} from '@heroicons/react/24/outline'

// export const dynamic = 'force-dynamic'

interface CredentialField {
    key: string
    label: string
    secret: boolean
}

interface GatewayConfig {
    id: string
    gatewayName: string
    displayName: string
    enabled: boolean
    environment: string
    credentials: Record<string, string>
    credentialFields: CredentialField[]
}

const GATEWAY_ICONS: Record<string, JSX.Element> = {
    stripe: <CreditCardIcon className="w-6 h-6" />,
    toyyibpay: <BanknotesIcon className="w-6 h-6" />,
    senangpay: <ShieldCheckIcon className="w-6 h-6" />,
}

const GATEWAY_DESCRIPTIONS: Record<string, string> = {
    stripe: 'Accept credit & debit card payments worldwide via Stripe.',
    toyyibpay: 'Accept FPX online banking payments in Malaysia via ToyyibPay.',
    senangpay: 'Accept Malaysian online banking payments via SenangPay.',
}

const GATEWAY_COLORS: Record<string, string> = {
    stripe: 'from-indigo-500 to-purple-600',
    toyyibpay: 'from-green-500 to-emerald-600',
    senangpay: 'from-cyan-500 to-blue-600',
}

export default function PaymentGatewaysPage() {
    const snackbar = useSnackbar()
    const [gateways, setGateways] = useState<GatewayConfig[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState<string | null>(null)
    const [editCreds, setEditCreds] = useState<Record<string, Record<string, string>>>({})
    const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({})

    const fetchGateways = async () => {
        try {
            const res = await api.get('/payment-gateways/admin')
            // Only show gateways we have UI metadata for
            const supported = res.data.filter((gw: any) => GATEWAY_ICONS[gw.gatewayName])
            setGateways(supported)

            // Initialize edit state with current masked values
            const creds: Record<string, Record<string, string>> = {}
            for (const gw of supported) {
                creds[gw.gatewayName] = { ...gw.credentials }
            }
            setEditCreds(creds)
        } catch (error) {
            console.error('Failed to fetch gateways:', error)
            snackbar.error('Failed to load payment gateways')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchGateways()
    }, [])

    const handleToggle = async (gatewayName: string, enabled: boolean) => {
        try {
            const res = await api.put(`/payment-gateways/${gatewayName}`, { enabled })
            setGateways((prev) =>
                prev.map((gw) => (gw.gatewayName === gatewayName ? { ...gw, ...res.data } : gw))
            )
            snackbar.success(`${enabled ? 'Enabled' : 'Disabled'} ${gatewayName}`)
        } catch (error) {
            console.error('Failed to toggle gateway:', error)
            snackbar.error('Failed to update gateway')
        }
    }

    const handleEnvironmentChange = async (gatewayName: string, environment: string) => {
        try {
            const res = await api.put(`/payment-gateways/${gatewayName}`, { environment })
            setGateways((prev) =>
                prev.map((gw) => (gw.gatewayName === gatewayName ? { ...gw, ...res.data } : gw))
            )
            snackbar.success(`Environment set to ${environment}`)
        } catch (error) {
            console.error('Failed to update environment:', error)
            snackbar.error('Failed to update environment')
        }
    }

    const handleSaveCredentials = async (gatewayName: string) => {
        setSaving(gatewayName)
        try {
            const credentials = editCreds[gatewayName] || {}
            const res = await api.put(`/payment-gateways/${gatewayName}`, { credentials })
            setGateways((prev) =>
                prev.map((gw) => (gw.gatewayName === gatewayName ? { ...gw, ...res.data } : gw))
            )
            // Update editCreds with new masked values
            setEditCreds((prev) => ({
                ...prev,
                [gatewayName]: { ...res.data.credentials },
            }))
            snackbar.success('Credentials saved securely')
        } catch (error) {
            console.error('Failed to save credentials:', error)
            snackbar.error('Failed to save credentials')
        } finally {
            setSaving(null)
        }
    }

    const updateCredField = (gatewayName: string, fieldKey: string, value: string) => {
        setEditCreds((prev) => ({
            ...prev,
            [gatewayName]: {
                ...prev[gatewayName],
                [fieldKey]: value,
            },
        }))
    }

    if (loading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-8 w-64 bg-white/5 rounded" />
                {[1, 2, 3].map((i) => (
                    <div key={i} className="h-64 glass rounded-2xl border border-card-border" />
                ))}
            </div>
        )
    }

    return (
        <div className="animate-slide-up space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Payment Gateways</h1>
                    <p className="text-gray-400 text-sm mt-1">
                        Manage which payment methods are available at checkout.
                    </p>
                </div>
            </div>

            {/* Gateway Cards */}
            <div className="space-y-6">
                {gateways.map((gw) => {
                    const isEdited =
                        editCreds[gw.gatewayName] &&
                        Object.keys(editCreds[gw.gatewayName]).some(
                            (k) => editCreds[gw.gatewayName][k] !== gw.credentials[k]
                        )

                    return (
                        <div
                            key={gw.gatewayName}
                            className={`glass rounded-2xl border transition-all ${gw.enabled
                                ? 'border-purple-500/40 shadow-lg shadow-purple-500/5'
                                : 'border-card-border opacity-80'
                                }`}
                        >
                            {/* Card Header */}
                            <div className="flex items-center justify-between p-6 border-b border-card-border">
                                <div className="flex items-center gap-4">
                                    <div
                                        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${GATEWAY_COLORS[gw.gatewayName] || 'from-gray-500 to-gray-600'
                                            } flex items-center justify-center text-white shadow-lg`}
                                    >
                                        {GATEWAY_ICONS[gw.gatewayName]}
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-semibold">{gw.displayName}</h3>
                                        <p className="text-sm text-gray-400">
                                            {GATEWAY_DESCRIPTIONS[gw.gatewayName]}
                                        </p>
                                    </div>
                                </div>

                                {/* Toggle */}
                                <button
                                    onClick={() => handleToggle(gw.gatewayName, !gw.enabled)}
                                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 focus:outline-none ${gw.enabled ? 'bg-purple-600' : 'bg-gray-700'
                                        }`}
                                >
                                    <span
                                        className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform duration-200 ${gw.enabled ? 'translate-x-6' : 'translate-x-1'
                                            }`}
                                    />
                                </button>
                            </div>

                            {/* Card Body */}
                            <div className="p-6 space-y-5">
                                {/* Environment Selector */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        Environment
                                    </label>
                                    <div className="flex gap-3">
                                        {['sandbox', 'production'].map((env) => (
                                            <button
                                                key={env}
                                                onClick={() => handleEnvironmentChange(gw.gatewayName, env)}
                                                className={`px-4 py-2 rounded-lg text-sm font-medium border transition-all capitalize ${gw.environment === env
                                                    ? env === 'production'
                                                        ? 'bg-red-500/20 border-red-500/40 text-red-400'
                                                        : 'bg-purple-500/20 border-purple-500/40 text-purple-400'
                                                    : 'bg-white/5 border-card-border text-gray-400 hover:border-gray-500'
                                                    }`}
                                            >
                                                {env === 'production' && '🔴 '}
                                                {env === 'sandbox' && '🟡 '}
                                                {env}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Credential Fields */}
                                <div>
                                    <div className="flex items-center justify-between mb-3">
                                        <label className="block text-sm font-medium text-gray-300">
                                            API Credentials
                                        </label>
                                        <button
                                            onClick={() =>
                                                setShowSecrets((prev) => ({
                                                    ...prev,
                                                    [gw.gatewayName]: !prev[gw.gatewayName],
                                                }))
                                            }
                                            className="text-xs text-gray-400 hover:text-white flex items-center gap-1 transition-colors"
                                        >
                                            {showSecrets[gw.gatewayName] ? (
                                                <>
                                                    <EyeSlashIcon className="w-4 h-4" /> Hide
                                                </>
                                            ) : (
                                                <>
                                                    <EyeIcon className="w-4 h-4" /> Show
                                                </>
                                            )}
                                        </button>
                                    </div>

                                    <div className="space-y-3">
                                        {gw.credentialFields.map((field) => (
                                            <div key={field.key}>
                                                <label className="block text-xs text-gray-500 mb-1">{field.label}</label>
                                                <input
                                                    type={
                                                        field.secret && !showSecrets[gw.gatewayName] ? 'password' : 'text'
                                                    }
                                                    value={editCreds[gw.gatewayName]?.[field.key] || ''}
                                                    onChange={(e) =>
                                                        updateCredField(gw.gatewayName, field.key, e.target.value)
                                                    }
                                                    onFocus={(e) => {
                                                        // Clear masked value on focus so user can type fresh
                                                        if (e.target.value.startsWith('****')) {
                                                            updateCredField(gw.gatewayName, field.key, '')
                                                        }
                                                    }}
                                                    placeholder={field.secret ? '••••••••••••' : `Enter ${field.label}`}
                                                    className="w-full px-4 py-2.5 bg-black/30 border border-card-border rounded-lg text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/50 transition-colors font-mono text-sm"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Save Button */}
                                <div className="flex justify-end pt-2">
                                    <button
                                        onClick={() => handleSaveCredentials(gw.gatewayName)}
                                        disabled={saving === gw.gatewayName || !isEdited}
                                        className={`px-6 py-2.5 rounded-lg text-sm font-medium transition-all ${isEdited
                                            ? 'bg-purple-600 hover:bg-purple-700 text-white'
                                            : 'bg-white/5 text-gray-500 cursor-not-allowed'
                                            }`}
                                    >
                                        {saving === gw.gatewayName ? 'Saving...' : 'Save Credentials'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
