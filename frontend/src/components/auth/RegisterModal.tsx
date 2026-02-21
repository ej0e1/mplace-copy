'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import intlTelInput from 'intl-tel-input/intlTelInputWithUtils'
import 'intl-tel-input/build/css/intlTelInput.css'
import { UserPlusIcon, ArrowRightIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useUIStore } from '@/src/store/ui'
import Modal from '../Modal'

export default function RegisterModal() {
    const router = useRouter()
    const { setAuth } = useAuthStore()
    const { isRegisterOpen, closeAll, openLogin } = useUIStore()

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        referralCode: '',
        acceptedTerms: false,
        marketing: false,
        phoneNumber: '',
    })
    const phoneInputRef = useRef<HTMLInputElement>(null)
    const [iti, setIti] = useState<any>(null)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const [config, setConfig] = useState<any>(null)

    // Modals for terms/privacy
    const [showTerms, setShowTerms] = useState(false)
    const [showPrivacy, setShowPrivacy] = useState(false)

    // Fetch public config
    useEffect(() => {
        if (isRegisterOpen && !config) {
            api.get('/config/public').then(res => setConfig(res.data)).catch(console.error)
        }
    }, [isRegisterOpen, config])

    useEffect(() => {
        if (isRegisterOpen && phoneInputRef.current) {
            const instance = intlTelInput(phoneInputRef.current, {
                initialCountry: 'auto',
                geoIpLookup: (callback) => {
                    fetch('https://ipapi.co/json')
                        .then((res) => res.json())
                        .then((data) => callback(data.country_code?.toLowerCase() || 'my'))
                        .catch(() => callback('my'))
                },
            })
            setIti(instance)
            return () => {
                instance.destroy()
            }
        }
    }, [isRegisterOpen])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        try {
            if (!formData.acceptedTerms) {
                setError('You must agree to the Terms of Service and Privacy Policy')
                setLoading(false)
                return
            }

            if (iti && formData.phoneNumber && !iti.isValidNumber()) {
                setError('Invalid phone number format')
                setLoading(false)
                return
            }

            const payload: any = {
                email: formData.email,
                password: formData.password,
                firstName: formData.firstName,
                lastName: formData.lastName,
                acceptedTermsVersion: config?.termsVersion || '1.0',
                acceptedPrivacyVersion: config?.privacyVersion || '1.0',
                acceptedMarketingEmails: formData.marketing,
                phoneNumber: iti && formData.phoneNumber ? iti.getNumber() : undefined,
            }
            if (formData.referralCode) {
                payload.referralCode = formData.referralCode
            }

            const res = await api.post('/auth/register', payload)
            setAuth(res.data.user, res.data.token)
            closeAll()
            router.push('/dashboard')
        } catch (err: any) {
            console.error('Registration error:', err)
            const errorMessage = err.response?.data?.error ||
                err.response?.data?.errors?.[0]?.msg ||
                err.message ||
                'Registration failed'
            setError(errorMessage)
        } finally {
            setLoading(false)
        }
    }

    return (
        <>
            <Modal isOpen={isRegisterOpen} onClose={closeAll}>
                <div className="text-center mb-6">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-accent-cyan/10 flex items-center justify-center">
                        <UserPlusIcon className="w-6 h-6 text-accent-cyan" />
                    </div>
                    <h1 className="text-xl font-bold text-white mb-1">Create Account</h1>
                    <p className="text-gray-400 text-sm">Join our marketplace and start trading</p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-3 rounded-lg mb-4">
                        <p className="text-sm">{error}</p>
                    </div>
                )}

                <form
                    onSubmit={handleSubmit}
                    className="space-y-3"
                >
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-medium mb-1.5 text-gray-300">First Name</label>
                            <input
                                type="text"
                                name="firstName"
                                value={formData.firstName}
                                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                                required
                                placeholder="John"
                                className="w-full px-3 py-2.5 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium mb-1.5 text-gray-300">Last Name</label>
                            <input
                                type="text"
                                name="lastName"
                                value={formData.lastName}
                                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                                required
                                placeholder="Doe"
                                className="w-full px-3 py-2.5 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500 text-sm"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium mb-1.5 text-gray-300">Email</label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            required
                            placeholder="you@example.com"
                            className="w-full px-3 py-2.5 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500 text-sm"
                        />
                    </div>

                    <div className="phone-input-container w-full">
                        <label className="block text-xs font-medium mb-1.5 text-gray-300">
                            Phone Number <span className="text-gray-500">(Optional)</span>
                        </label>
                        <input
                            ref={phoneInputRef}
                            type="tel"
                            value={formData.phoneNumber}
                            onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                            className="w-full px-3 py-2.5 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500 text-sm"
                        />
                        <style jsx global>{`
                            .iti { width: 100%; display: block; }
                            .iti__country-list { 
                                background-color: #0f1219 !important; 
                                border: 1px solid #1f2937 !important; 
                                color: white !important; 
                                border-radius: 0.5rem !important;
                                box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.25) !important;
                                width: 100% !important;
                                max-width: 320px !important;
                            }
                            .iti__search-input {
                                background-color: #1a1e29 !important;
                                border: 1px solid #2d3748 !important;
                                color: white !important;
                                border-radius: 0.375rem !important;
                            }
                            .iti__country:hover, .iti__country.iti__highlight { 
                                background-color: #1f2937 !important; 
                            }
                            .iti__selected-flag { background-color: transparent !important; }
                            .iti__country-name { color: #d1d5db !important; }
                            .iti__dial-code { color: #9ca3af !important; }
                            .iti__country.iti__highlight .iti__country-name, .iti__country.iti__highlight .iti__dial-code { color: white !important; }
                            .iti__divider { border-bottom: 1px solid #1f2937 !important; }
                        `}</style>
                    </div>

                    <div>
                        <label className="block text-xs font-medium mb-1.5 text-gray-300">Password</label>
                        <input
                            type="password"
                            name="password"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            required
                            minLength={6}
                            placeholder="••••••••"
                            className="w-full px-3 py-2.5 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500 text-sm"
                        />
                        <p className="text-[10px] text-gray-500 mt-1">Minimum 6 characters</p>
                    </div>

                    <div>
                        <label className="block text-xs font-medium mb-1.5 text-gray-300">
                            Referral Code <span className="text-gray-500">(Optional)</span>
                        </label>
                        <input
                            type="text"
                            name="referralCode"
                            value={formData.referralCode}
                            onChange={(e) => setFormData({ ...formData, referralCode: e.target.value })}
                            placeholder="Enter referral code"
                            className="w-full px-3 py-2.5 bg-card border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-cyan focus:border-transparent text-white placeholder-gray-500 text-sm"
                        />
                    </div>

                    <div className="space-y-2 pt-1">
                        <div className="flex items-start gap-2">
                            <input
                                type="checkbox"
                                name="acceptedTerms"
                                id="terms"
                                checked={formData.acceptedTerms}
                                onChange={(e) => setFormData({ ...formData, acceptedTerms: e.target.checked })}
                                className="mt-0.5 h-3.5 w-3.5 rounded border-gray-600 bg-gray-700 text-accent-cyan focus:ring-accent-cyan focus:ring-offset-gray-900"
                            />
                            <label htmlFor="terms" className="text-xs text-gray-400 leading-tight">
                                I agree to the <button type="button" onClick={() => setShowTerms(true)} className="text-accent-cyan hover:underline">Terms of Service</button> and <button type="button" onClick={() => setShowPrivacy(true)} className="text-accent-cyan hover:underline">Privacy Policy</button>
                            </label>
                        </div>
                        <div className="flex items-start gap-2">
                            <input
                                type="checkbox"
                                name="marketing"
                                id="marketing"
                                checked={formData.marketing}
                                onChange={(e) => setFormData({ ...formData, marketing: e.target.checked })}
                                className="mt-0.5 h-3.5 w-3.5 rounded border-gray-600 bg-gray-700 text-accent-cyan focus:ring-accent-cyan focus:ring-offset-gray-900"
                            />
                            <label htmlFor="marketing" className="text-xs text-gray-400 leading-tight">
                                Receive marketing emails about new products and deals
                            </label>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-accent-cyan hover:bg-accent-cyan/90 disabled:bg-gray-800 disabled:text-gray-500 text-black font-semibold py-2.5 rounded-lg transition-all flex items-center justify-center gap-2 mt-2 text-sm"
                    >
                        {loading ? 'Creating account...' : (
                            <>
                                Create Account
                                <ArrowRightIcon className="w-4 h-4" />
                            </>
                        )}
                    </button>
                </form>

                <div className="mt-4 pt-4 border-t border-card-border">
                    <p className="text-center text-gray-400 text-sm">
                        Already have an account?{' '}
                        <button type="button" onClick={openLogin} className="text-accent-cyan hover:text-accent-cyan/80 font-medium">
                            Sign in
                        </button>
                    </p>
                </div>
            </Modal>

            {showTerms && (
                <LegalModal title="Terms of Service" content={config?.termsContent} onClose={() => setShowTerms(false)} />
            )}
            {showPrivacy && (
                <LegalModal title="Privacy Policy" content={config?.privacyContent} onClose={() => setShowPrivacy(false)} />
            )}
        </>
    )
}

function LegalModal({ title, content, onClose }: { title: string; content: string; onClose: () => void }) {
    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-[#0f1219] w-full max-w-2xl max-h-[80vh] rounded-2xl border border-gray-800 flex flex-col shadow-2xl relative z-10">
                <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-[#151923] rounded-t-2xl">
                    <h2 className="text-xl font-bold text-white">{title}</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors p-1 hover:bg-white/10 rounded-lg">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                <div className="p-6 overflow-y-auto overflow-x-hidden text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                    {content || 'No content available.'}
                </div>
                <div className="p-6 border-t border-gray-800 flex justify-end bg-[#151923] rounded-b-2xl">
                    <button onClick={onClose} className="px-5 py-2.5 bg-accent-cyan text-black rounded-lg font-semibold hover:bg-accent-cyan/90 transition-all">
                        Close
                    </button>
                </div>
            </div>
        </div>
    )
}
