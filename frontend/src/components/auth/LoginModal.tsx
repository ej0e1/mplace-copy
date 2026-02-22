'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { CheckCircleIcon, KeyIcon, EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useCartStore } from '@/src/store/cart'
import { useUIStore } from '@/src/store/ui'
import Modal from '../Modal'

function LoginContent() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const justRegistered = searchParams.get('registered') === '1'
    const { setAuth } = useAuthStore()
    const { isLoginOpen, closeAll, openRegister, openResetPassword } = useUIStore()

    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [banReason, setBanReason] = useState('')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setBanReason('')
        setLoading(true)

        try {
            const res = await api.post('/auth/login', { email, password })
            setAuth(res.data.user, res.data.token)
            closeAll()
            router.push('/dashboard')
        } catch (err: any) {
            const errorMessage = err.response?.data?.error || 'Login failed'
            setError(errorMessage)

            if (err.response?.status === 403 && err.response?.data?.banReason) {
                setBanReason(err.response.data.banReason)
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <Modal isOpen={isLoginOpen} onClose={closeAll}>
            <div className="text-center mb-8">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-accent-cyan/10 flex items-center justify-center">
                    <KeyIcon className="w-8 h-8 text-accent-cyan" />
                </div>
                <h1 className="text-2xl font-bold text-white mb-2">
                    Sign In
                </h1>
                <p className="text-gray-400 text-sm">
                    Welcome back! Sign in to your account
                </p>
            </div>

            {justRegistered && (
                <div className="flex items-start gap-3 bg-green-500/10 border border-green-500/30 text-green-400 px-4 py-3 rounded-lg mb-6">
                    <CheckCircleIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <p className="text-sm leading-snug">
                        Account created successfully!{' '}
                        <span className="text-green-300 font-medium">Please verify your email before logging in.</span>
                    </p>
                </div>
            )}

            {error && (
                <div className={`px-4 py-3 rounded-lg mb-6 ${error === 'Account banned'
                    ? 'bg-red-900/30 border border-red-700 text-red-300'
                    : 'bg-red-500/10 border border-red-500/30 text-red-400'
                    }`}>
                    <p className="font-medium text-sm">{error}</p>
                    {banReason && (
                        <p className="text-sm mt-1 text-red-300/80">{banReason}</p>
                    )}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="space-y-5"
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

                <div>
                    <label className="block text-sm font-medium mb-2 text-gray-300">
                        <div className="flex justify-between items-center">
                            <span>Password</span>
                            <button
                                type="button"
                                onClick={openResetPassword}
                                className="text-xs text-accent-cyan hover:text-accent-cyan/80 transition-colors"
                                tabIndex={-1}
                            >
                                Forgot password?
                            </button>
                        </div>
                    </label>
                    <div className="relative">
                        <input
                            type={showPassword ? "text" : "password"}
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="Enter your password"
                            className="w-full pl-4 pr-12 py-3 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500"
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            tabIndex={-1}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors focus:outline-none"
                        >
                            {showPassword ? (
                                <EyeSlashIcon className="w-5 h-5" />
                            ) : (
                                <EyeIcon className="w-5 h-5" />
                            )}
                        </button>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 text-black font-semibold py-3 rounded-lg transition-all flex items-center justify-center gap-2"
                >
                    {loading ? 'Signing In...' : 'Sign In'}
                </button>
            </form>

            <div className="mt-6 pt-6 border-t border-card-border">
                <p className="text-center text-gray-400 text-sm">
                    Don't have an account?{' '}
                    <button type="button" onClick={openRegister} className="text-accent-cyan hover:text-accent-cyan/80 font-medium">
                        Sign up
                    </button>
                </p>
            </div>
        </Modal>
    )
}

export default function LoginModal() {
    return (
        <Suspense fallback={null}>
            <LoginContent />
        </Suspense>
    )
}
