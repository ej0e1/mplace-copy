export interface SiteAnnouncement {
  id: string
  enabled: boolean
  text: string
  fontSize: '12px' | '14px' | '16px' | '18px' | '20px'
  fontWeight: 'normal' | 'medium' | 'bold'
  textColor: string
  backgroundColor: string
  icon: string | null
  link: string | null
  updatedAt: string
}

export interface SiteAnnouncementPayload {
  enabled: boolean
  text: string
  fontSize: '12px' | '14px' | '16px' | '18px' | '20px'
  fontWeight: 'normal' | 'medium' | 'bold'
  textColor: string
  backgroundColor: string
  icon: string | null
  link: string | null
}

export const DEFAULT_ANNOUNCEMENT: SiteAnnouncementPayload = {
  enabled: true,
  text: 'Referral system is live! Earn 50% lifetime share!',
  fontSize: '14px',
  fontWeight: 'medium',
  textColor: '#d1d5db',
  backgroundColor: '#111827',
  icon: 'Gift',
  link: null,
}
