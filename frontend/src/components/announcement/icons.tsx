import {
  Bell,
  Gift,
  Info,
  LayoutDashboard,
  Megaphone,
  Sparkles,
  BadgePercent,
  type LucideIcon,
} from 'lucide-react'

export const ANNOUNCEMENT_ICON_OPTIONS = [
  { value: '', label: 'No Icon' },
  { value: 'Megaphone', label: 'Megaphone' },
  { value: 'Gift', label: 'Gift' },
  { value: 'Bell', label: 'Bell' },
  { value: 'Info', label: 'Info' },
  { value: 'Sparkles', label: 'Sparkles' },
  { value: 'LayoutDashboard', label: 'Dashboard' },
  { value: 'BadgePercent', label: 'BadgePercent' },
] as const

const ICON_MAP: Record<string, LucideIcon> = {
  Megaphone,
  Gift,
  Bell,
  Info,
  Sparkles,
  LayoutDashboard,
  BadgePercent,
}

export function getAnnouncementIcon(iconName?: string | null): LucideIcon | null {
  if (!iconName) return null
  return ICON_MAP[iconName] || null
}
