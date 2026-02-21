'use client'

import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { BanknotesIcon } from '@heroicons/react/24/outline'
import { useAuthStore } from '@/src/store/auth'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'

export function SettingsTab({ onSettingsUpdate }: { onSettingsUpdate?: () => Promise<void> }) {
  const snackbar = useSnackbar()
  const { user, updateUser } = useAuthStore()
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState({
    businessName: '',
    businessDescription: '',
    contactEmail: '',
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
  })

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const res = await api.get('/seller/settings')
      setSettings({
        businessName: res.data.businessName || '',
        businessDescription: res.data.businessDescription || '',
        contactEmail: res.data.contactEmail || '',
        bankName: res.data.bankName || '',
        accountHolderName: res.data.accountHolderName || '',
        accountNumber: res.data.accountNumber || '',
      })
    } catch (error) {
      console.error('Failed to fetch settings:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.put('/seller/settings', settings)

      // Update local state with response
      setSettings({
        businessName: res.data.businessName || '',
        businessDescription: res.data.businessDescription || '',
        contactEmail: res.data.contactEmail || '',
        bankName: res.data.bankName || '',
        accountHolderName: res.data.accountHolderName || '',
        accountNumber: res.data.accountNumber || '',
      })

      // Sync with global auth state
      if (updateUser) {
        updateUser(res.data)
      }

      snackbar.success('Settings saved!')

      // Refresh dashboard in background after alert (don't wait for it or show errors)
      if (onSettingsUpdate) {
        // Use setTimeout to ensure alert is shown first, then refresh happens in background
        setTimeout(() => {
          onSettingsUpdate().catch((error) => {
            // Silently handle refresh errors - settings are already saved
            console.error('Failed to refresh dashboard:', error)
          })
        }, 100)
      }
    } catch (error: any) {
      console.error('Save settings error:', error)
      snackbar.error(error.response?.data?.error || 'Failed to save settings')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-2xl sm:text-3xl font-bold mb-6">Seller Settings</h2>

      {loading && !settings.businessName ? (
        <div className="glass rounded-2xl p-6 border border-card-border animate-pulse space-y-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-32 bg-white/5 rounded"></div>
              <div className="h-12 w-full bg-white/5 rounded-lg"></div>
            </div>
          ))}
          <div className="h-12 w-full bg-white/5 rounded-lg pt-6"></div>
        </div>
      ) : (
        <div className="glass rounded-2xl p-4 sm:p-6 border border-card-border">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Business Name</label>
              <input
                type="text"
                value={settings.businessName}
                onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
                placeholder="Your business name"
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Business Description</label>
              <textarea
                value={settings.businessDescription}
                onChange={(e) => setSettings({ ...settings, businessDescription: e.target.value })}
                placeholder="Describe your business..."
                rows={4}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-gray-300">Contact Email</label>
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                placeholder={user?.email || "your-email@example.com"}
                className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
              />
              <p className="text-xs text-gray-500 mt-1">This email will be shown to buyers for inquiries</p>
            </div>

            <div className="pt-6 border-t border-card-border/50">
              <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <BanknotesIcon className="w-5 h-5 text-purple-400" />
                Withdrawal Bank Details
              </h4>
              <p className="text-sm text-gray-400 mb-6">
                These details will be used for all your withdrawal requests. Ensure they are accurate.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Bank Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Maybank, CIMB, etc."
                    value={settings.bankName}
                    onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Account Holder Name</label>
                  <input
                    type="text"
                    placeholder="As shown on bank statement"
                    value={settings.accountHolderName}
                    onChange={(e) => setSettings({ ...settings, accountHolderName: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                  />
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2 text-gray-300">Account Number</label>
                <input
                  type="text"
                  placeholder="Enter full account number"
                  value={settings.accountNumber}
                  onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                />
              </div>
            </div>


            <button
              type="submit"
              disabled={loading}
              className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
