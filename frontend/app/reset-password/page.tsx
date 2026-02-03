'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { KeyIcon, ArrowRightIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import Navigation from '@/src/components/Navigation'

function ResetPasswordContent() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const token = searchParams.get('token')

    const [newPassword, setNewPassword] = useState('')
    const [error, setError] = useState('')
    const [success, setSuccess] = useState(false)
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!token) {
            setError('Invalid or missing token')
            return
        }

        setError('')
        setLoading(true)

        try {
            await api.post('/auth/reset-password', { token, newPassword })
            setSuccess(true)
            setTimeout(() => {
                router.push('/login')
            }, 3000)
        } catch (err: any) {
            setError(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Reset failed')
        } finally {
            setLoading(false)
        }
    }

    if (!token) {
        return (
            <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 flex items-center justify-center">
                    <KeyIcon className="w-8 h-8 text-red-500" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">Invalid Link</h1>
                <p className="text-gray-400 text-sm mb-6">This password reset link is invalid or has expired.</p>
                <Link href="/login" className="text-accent-cyan hover:text-white transition-colors">
                    Back to Login
                </Link>
            </div>
        )
    }

    return (
        <>
            <div className="text-center mb-8">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-accent-cyan/10 flex items-center justify-center">
                    <KeyIcon className="w-8 h-8 text-accent-cyan" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">Set New Password</h1>
                <p className="text-gray-400 text-sm">Choose a strong password for your account</p>
            </div>

            {success ? (
                <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center">
                        <CheckCircleIcon className="w-8 h-8 text-green-500" />
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">Password Reset!</h2>
                    <p className="text-gray-400 text-sm mb-6">Your password has been updated successfully. Redirecting to login...</p>
                </div>
            ) : (
                <>
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg mb-6 text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <label className="block text-sm font-medium mb-2 text-gray-300">New Password</label>
                            <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                required
                                minLength={8}
                                placeholder="••••••••"
                                className="w-full px-4 py-3 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                At least 8 characters with uppercase, lowercase, and number
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 text-black font-semibold py-3 rounded-lg transition-all flex items-center justify-center gap-2"
                        >
                            {loading ? 'Reseting...' : (
                                <>
                                    Reset Password
                                    <ArrowRightIcon className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </form>
                </>
            )}
        </>
    )
}

export default function ResetPasswordPage() {
    return (
        <div className="min-h-screen bg-background relative z-10">
            <Navigation />
            <div className="flex items-center justify-center px-4 py-12 min-h-[calc(100vh-73px)]">
                <div className="w-full max-w-md">
                    <div className="glass rounded-2xl p-8 border border-card-border">
                        <Suspense fallback={<div className="text-white text-center">Loading...</div>}>
                            <ResetPasswordContent />
                        </Suspense>
                    </div>
                </div>
            </div>
        </div>
    )
}
