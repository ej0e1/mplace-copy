'use client'

import { useEffect, useMemo, useState } from 'react'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useConfirm } from '@/src/hooks/useConfirm'
import {
  DEFAULT_ANNOUNCEMENT,
  type SiteAnnouncement,
  type SiteAnnouncementPayload,
} from '@/src/types/announcement'
import { ANNOUNCEMENT_ICON_OPTIONS, getAnnouncementIcon } from '@/src/components/announcement/icons'
import { fetchPublicConfig, invalidatePublicConfigCache } from '@/src/lib/publicConfig'

const FONT_SIZES: SiteAnnouncementPayload['fontSize'][] = ['12px', '14px', '16px', '18px', '20px']
const FONT_WEIGHTS: SiteAnnouncementPayload['fontWeight'][] = ['normal', 'medium', 'bold']

function toPayload(data: Partial<SiteAnnouncement> | null | undefined): SiteAnnouncementPayload {
  return {
    enabled: data?.enabled ?? DEFAULT_ANNOUNCEMENT.enabled,
    text: data?.text || DEFAULT_ANNOUNCEMENT.text,
    fontSize: (data?.fontSize as SiteAnnouncementPayload['fontSize']) || DEFAULT_ANNOUNCEMENT.fontSize,
    fontWeight: (data?.fontWeight as SiteAnnouncementPayload['fontWeight']) || DEFAULT_ANNOUNCEMENT.fontWeight,
    textColor: data?.textColor || DEFAULT_ANNOUNCEMENT.textColor,
    backgroundColor: data?.backgroundColor || DEFAULT_ANNOUNCEMENT.backgroundColor,
    icon: data?.icon ?? DEFAULT_ANNOUNCEMENT.icon,
    link: data?.link ?? DEFAULT_ANNOUNCEMENT.link,
  }
}

export default function AnnouncementBarSettings() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [announcementId, setAnnouncementId] = useState<string | null>(null)
  const [form, setForm] = useState<SiteAnnouncementPayload>(DEFAULT_ANNOUNCEMENT)

  useEffect(() => {
    fetchAnnouncement()
  }, [])

  const fetchAnnouncement = async () => {
    try {
      const res = await api.get('/admin/announcement')
      setAnnouncementId(res.data.id)
      setForm(toPayload(res.data))
    } catch (error) {
      console.error('Failed to fetch announcement:', error)
      snackbar.error('Failed to load announcement settings')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    const result = await confirmAction({
      title: 'Save Announcement',
      description: 'Apply these announcement bar settings on marketplace homepage?',
      confirmText: 'Save Announcement',
      variant: 'warning',
    })

    if (!result.confirmed) return

    try {
      setSaving(true)
      const payload = {
        ...form,
        text: form.text.trim(),
        icon: form.icon || null,
        link: form.link?.trim() || null,
      }
      const res = await api.put('/admin/announcement', payload)
      setAnnouncementId(res.data.id)
      setForm(toPayload(res.data))
      if (typeof window !== 'undefined') {
        invalidatePublicConfigCache(true)
        void fetchPublicConfig(true).catch(() => null)
        window.dispatchEvent(new CustomEvent('announcement:updated'))
      }
      snackbar.success('Announcement updated')
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update announcement')
    } finally {
      setSaving(false)
    }
  }

  const Icon = useMemo(() => getAnnouncementIcon(form.icon), [form.icon])

  if (loading) {
    return (
      <div className="space-y-3 animate-pulse">
        <div className="h-6 w-44 bg-white/10 rounded" />
        <div className="h-28 bg-white/5 rounded-xl border border-card-border" />
      </div>
    )
  }

  return (
    <div className="pt-6 border-t border-card-border">
      <h3 className="text-lg font-semibold mb-4">Announcement Bar</h3>

      <form onSubmit={handleSave} className="space-y-4">
        <label className="flex items-center gap-3 text-sm text-gray-200">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
            className="h-4 w-4 rounded border-card-border bg-white/5 text-purple-500 focus:ring-purple-500"
          />
          <span>Enable Announcement</span>
        </label>

        <div>
          <label className="block text-sm font-medium mb-2 text-gray-300">Message Text</label>
          <textarea
            value={form.text}
            onChange={(e) => setForm((prev) => ({ ...prev, text: e.target.value }))}
            rows={3}
            maxLength={300}
            placeholder="Referral system is live! Earn 50% lifetime share!"
            className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Font Size</label>
            <select
              value={form.fontSize}
              onChange={(e) => setForm((prev) => ({ ...prev, fontSize: e.target.value as SiteAnnouncementPayload['fontSize'] }))}
              className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
            >
              {FONT_SIZES.map((size) => (
                <option key={size} value={size} className="bg-gray-900">
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Font Weight</label>
            <select
              value={form.fontWeight}
              onChange={(e) => setForm((prev) => ({ ...prev, fontWeight: e.target.value as SiteAnnouncementPayload['fontWeight'] }))}
              className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
            >
              {FONT_WEIGHTS.map((weight) => (
                <option key={weight} value={weight} className="bg-gray-900">
                  {weight}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Text Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.textColor}
                onChange={(e) => setForm((prev) => ({ ...prev, textColor: e.target.value }))}
                className="h-11 w-14 rounded border border-card-border bg-transparent"
              />
              <input
                type="text"
                value={form.textColor}
                onChange={(e) => setForm((prev) => ({ ...prev, textColor: e.target.value }))}
                className="flex-1 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Background Color</label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.backgroundColor}
                onChange={(e) => setForm((prev) => ({ ...prev, backgroundColor: e.target.value }))}
                className="h-11 w-14 rounded border border-card-border bg-transparent"
              />
              <input
                type="text"
                value={form.backgroundColor}
                onChange={(e) => setForm((prev) => ({ ...prev, backgroundColor: e.target.value }))}
                className="flex-1 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Icon (Optional)</label>
            <select
              value={form.icon || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, icon: e.target.value || null }))}
              className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
            >
              {ANNOUNCEMENT_ICON_OPTIONS.map((opt) => (
                <option key={opt.value || 'none'} value={opt.value} className="bg-gray-900">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-gray-300">Optional Link URL</label>
            <input
              type="url"
              value={form.link || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, link: e.target.value || null }))}
              placeholder="https://example.com"
              className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-gray-300">Live Preview</label>
          <div
            className="rounded-xl border border-white/15 px-4 py-3 overflow-hidden"
            style={{
              backgroundColor: form.backgroundColor,
              backgroundImage: `linear-gradient(90deg, ${form.backgroundColor}, ${form.backgroundColor}CC)`,
              color: form.textColor,
              fontSize: form.fontSize,
              fontWeight: form.fontWeight,
            }}
          >
            <div className="flex items-center justify-center gap-2 text-center">
              {Icon && <Icon className="h-4 w-4 shrink-0" />}
              <span className="break-words">{form.text || DEFAULT_ANNOUNCEMENT.text}</span>
            </div>
          </div>
          {form.link && (
            <p className="mt-2 text-xs text-gray-400 break-all">
              Link: {form.link}
            </p>
          )}
          <p className="mt-1 text-xs text-gray-500">
            Announcement ID: {announcementId || 'Not created'}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 disabled:opacity-60 rounded-lg font-medium transition-all"
        >
          {saving ? 'Saving...' : 'Save Announcement'}
        </button>
      </form>
    </div>
  )
}
