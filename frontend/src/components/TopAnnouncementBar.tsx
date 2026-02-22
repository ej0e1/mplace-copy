'use client'

import { useEffect, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { DEFAULT_ANNOUNCEMENT, type SiteAnnouncement } from '@/src/types/announcement'
import { getAnnouncementIcon } from '@/src/components/announcement/icons'
import { fetchPublicConfig, getCachedPublicConfig, invalidatePublicConfigCache } from '@/src/lib/publicConfig'

function withAlpha(hex: string, alpha = 'CC') {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return hex
  return `${hex}${alpha}`
}

export default function TopAnnouncementBar() {
  const [announcement, setAnnouncement] = useState<SiteAnnouncement | null>(null)
  const [loading, setLoading] = useState(true)
  const [dismissed, setDismissed] = useState(false)
  const [showAnimated, setShowAnimated] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    let mountedInternal = true

    const fetchAnnouncement = async (force = false) => {
      try {
        const config = await fetchPublicConfig(force)
        const data = (config.announcement as SiteAnnouncement | null) || null
        if (mountedInternal) setAnnouncement(data)
      } catch {
        if (mountedInternal) {
          setAnnouncement(null)
        }
      } finally {
        if (mountedInternal) {
          setLoading(false)
          requestAnimationFrame(() => setShowAnimated(true))
        }
      }
    }

    fetchAnnouncement()
    const onAnnouncementUpdated = () => {
      setDismissed(false)
      invalidatePublicConfigCache()
      void fetchAnnouncement(true)
    }
    const onPublicConfigUpdated = () => {
      setDismissed(false)
      const latest = getCachedPublicConfig()?.announcement as SiteAnnouncement | null
      if (mountedInternal) {
        setAnnouncement(latest || null)
        setLoading(false)
      }
    }

    window.addEventListener('announcement:updated', onAnnouncementUpdated)
    window.addEventListener('public-config:updated', onPublicConfigUpdated)

    return () => {
      mountedInternal = false
      window.removeEventListener('announcement:updated', onAnnouncementUpdated)
      window.removeEventListener('public-config:updated', onPublicConfigUpdated)
    }
  }, [])

  const activeAnnouncement = announcement && announcement.enabled ? announcement : null
  const Icon = useMemo(() => getAnnouncementIcon(activeAnnouncement?.icon), [activeAnnouncement?.icon])

  if (!mounted || loading || dismissed || !activeAnnouncement) {
    return null
  }

  const content = (
    <div
      className="w-full border-b border-white/10"
      style={{
        backgroundColor: activeAnnouncement.backgroundColor || DEFAULT_ANNOUNCEMENT.backgroundColor,
        backgroundImage: `linear-gradient(90deg, ${activeAnnouncement.backgroundColor || DEFAULT_ANNOUNCEMENT.backgroundColor}, ${withAlpha(activeAnnouncement.backgroundColor || DEFAULT_ANNOUNCEMENT.backgroundColor)})`,
        color: activeAnnouncement.textColor || DEFAULT_ANNOUNCEMENT.textColor,
        fontSize: activeAnnouncement.fontSize || DEFAULT_ANNOUNCEMENT.fontSize,
        fontWeight: activeAnnouncement.fontWeight || DEFAULT_ANNOUNCEMENT.fontWeight,
      }}
    >
      <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
        <div className={`relative flex items-center justify-center gap-2 py-3 sm:py-3.5 text-center transition-all duration-300 ${showAnimated ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'}`}>
          {Icon && <Icon className="h-4 w-4 shrink-0" />}
          <span className="break-words pr-8 sm:pr-10">{activeAnnouncement.text}</span>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-0 top-1/2 -translate-y-1/2 rounded-md p-1 hover:bg-black/20 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )

  if (activeAnnouncement.link) {
    return (
      <a href={activeAnnouncement.link} className="block" target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    )
  }

  return content
}
