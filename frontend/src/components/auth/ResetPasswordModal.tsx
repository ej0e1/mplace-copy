'use client'

import { useState, useEffect } from 'react'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useUIStore } from '@/src/store/ui'
import Modal from '../Modal'

export default function ResetPasswordModal() {
    const { isResetPasswordOpen, closeAll, openLogin } = useUIStore()

    const [email, setEmail] = useState('')
    const [error, setError] = useState('')
    const [successMessage, setSuccessMessage] = useState('')
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (isResetPasswordOpen) {
            setEmail('')
            setError('')
            setSuccessMessage('')
        }
    }, [isResetPasswordOpen])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setSuccessMessage('')
        setLoading(true)

        try {
            const res = await api.post('/auth/forgot-password', { email })
            setSuccessMessage(res.data.message)
        } catch (err: any) {
            setError(err.response?.data?.error || 'Request failed')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Modal isOpen={isResetPasswordOpen} onClose={closeAll}>
            <div className="flex items-center gap-3 mb-2">
                <button
                    onClick={openLogin}
                    className="text-gray-400 hover:text-white transition-colors"
                >
                    <ArrowLeftIcon className="w-5 h-5" />
                </button>
                <h1 className="text-xl font-bold text-white">Reset Password</h1>
            </div>
            <p className="text-gray-400 text-sm mb-6 pl-8">
                Enter your email and we'll send you a reset link
            </p>

            {error && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg mb-6">
                    <p className="font-medium text-sm">{error}</p>
                </div>
            )}

            {successMessage && (
                <div className="bg-green-500/10 border border-green-500/30 text-green-400 px-4 py-3 rounded-lg mb-6">
                    <p className="font-medium text-sm">{successMessage}</p>
                </div>
            )}

            <form
                method="POST"
                action="/api/auth/forgot-password"
                onSubmit={handleSubmit}
                className="space-y-4"
            >
                <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">Email Address</label>
                    <input
                        type="email"
                        name="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="you@example.com"
                        className="w-full px-4 py-3 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 text-black font-semibold py-3 rounded-lg transition-all"
                >
                    {loading ? 'Sending Link...' : 'Send Reset Link'}
                </button>
            </form>
        </Modal>
    )
}
