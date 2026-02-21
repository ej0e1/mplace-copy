'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { EnvelopeIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import Navigation from '@/src/components/Navigation'

function VerifyEmailContent() {
    const searchParams = useSearchParams()
    const token = searchParams.get('token')

    const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
    const [message, setMessage] = useState('')

    useEffect(() => {
        if (!token) {
            setStatus('error')
            setMessage('Invalid or missing verification link. Please check your email.')
            return
        }

        api.post('/auth/verify-email', { token })
            .then((res) => {
                setStatus('success')
                setMessage(res.data?.message || 'Email verified successfully. You can now log in.')
            })
            .catch((err) => {
                setStatus('error')
                setMessage(
                    err.response?.data?.error ||
                    err.response?.data?.errors?.[0]?.msg ||
                    'Verification failed. The link may have expired.'
                )
            })
    }, [token])

    if (status === 'loading') {
        return (
            <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-accent-cyan/10 flex items-center justify-center">
                    <EnvelopeIcon className="w-8 h-8 text-accent-cyan animate-pulse" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">Verifying your email...</h1>
                <p className="text-gray-400 text-sm">Please wait a moment.</p>
            </div>
        )
    }

    if (status === 'success') {
        return (
            <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center">
                    <CheckCircleIcon className="w-8 h-8 text-green-500" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">Email Verified!</h1>
                <p className="text-gray-400 text-sm mb-8">{message}</p>
                <Link
                    href="/login"
                    className="inline-flex items-center gap-2 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold py-3 px-8 rounded-lg transition-all"
                >
                    Sign In to Your Account
                </Link>
            </div>
        )
    }

    return (
        <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 flex items-center justify-center">
                <XCircleIcon className="w-8 h-8 text-red-500" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Verification Failed</h1>
            <p className="text-gray-400 text-sm mb-8">{message}</p>
            <Link href="/" className="text-accent-cyan hover:text-white transition-colors text-sm">
                Go back to Home
            </Link>
        </div>
    )
}

export default function VerifyEmailPage() {
    return (
        <div className="min-h-screen bg-background relative z-10">
            <Navigation />
            <div className="flex items-center justify-center px-4 py-12 min-h-[calc(100vh-73px)]">
                <div className="w-full max-w-md">
                    <div className="glass rounded-2xl p-8 border border-card-border">
                        <Suspense fallback={<div className="text-white text-center">Loading...</div>}>
                            <VerifyEmailContent />
                        </Suspense>
                    </div>
                </div>
            </div>
        </div>
    )
}
