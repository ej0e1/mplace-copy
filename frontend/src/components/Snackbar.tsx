'use client'

import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { CheckCircleIcon, XCircleIcon, ExclamationTriangleIcon, InformationCircleIcon, XMarkIcon, ClipboardIcon } from '@heroicons/react/24/outline'

type SnackbarType = 'success' | 'error' | 'warning' | 'info'

interface Snackbar {
  id: string
  type: SnackbarType
  message: string
  duration?: number
}

interface SnackbarContextType {
  show: (type: SnackbarType, message: string, duration?: number) => void
  success: (message: string) => void
  error: (message: string) => void
  warning: (message: string) => void
  info: (message: string) => void
  copied: (what?: string) => void
  dismiss: (id: string) => void
}

const SnackbarContext = createContext<SnackbarContextType | null>(null)

export function useSnackbar() {
  const context = useContext(SnackbarContext)
  if (!context) {
    throw new Error('useSnackbar must be used within a SnackbarProvider')
  }
  return context
}

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [snackbars, setSnackbars] = useState<Snackbar[]>([])

  const dismiss = useCallback((id: string) => {
    setSnackbars((prev) => prev.map((s) =>
      s.id === id ? { ...s, exiting: true } : s
    ))
    setTimeout(() => {
      setSnackbars((prev) => prev.filter((s) => s.id !== id))
    }, 200)
  }, [])

  const show = useCallback((type: SnackbarType, message: string, duration = 4000) => {
    const id = Math.random().toString(36).substring(2, 9)
    const snackbar: Snackbar = { id, type, message, duration }

    setSnackbars((prev) => {
      // Limit to 5 snackbars max
      const limited = prev.slice(-4)
      return [...limited, snackbar]
    })

    if (duration > 0) {
      setTimeout(() => {
        dismiss(id)
      }, duration)
    }
  }, [dismiss])

  const success = useCallback((message: string) => {
    show('success', message)
  }, [show])

  const error = useCallback((message: string) => {
    show('error', message, 6000)
  }, [show])

  const warning = useCallback((message: string) => {
    show('warning', message)
  }, [show])

  const info = useCallback((message: string) => {
    show('info', message)
  }, [show])

  const copied = useCallback((what?: string) => {
    show('success', what ? `${what} copied to clipboard` : 'Copied to clipboard', 2000)
  }, [show])

  return (
    <SnackbarContext.Provider value={{ show, success, error, warning, info, copied, dismiss }}>
      {children}
      <SnackbarContainer snackbars={snackbars} dismiss={dismiss} />
    </SnackbarContext.Provider>
  )
}

function SnackbarContainer({ snackbars, dismiss }: { snackbars: Snackbar[]; dismiss: (id: string) => void }) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[300] flex flex-col gap-2 pointer-events-none">
      {snackbars.map((snackbar, index) => (
        <SnackbarItem
          key={snackbar.id}
          snackbar={snackbar}
          onDismiss={() => dismiss(snackbar.id)}
          index={index}
        />
      ))}
    </div>
  )
}

function SnackbarItem({ snackbar, onDismiss, index }: { snackbar: Snackbar & { exiting?: boolean }; onDismiss: () => void; index: number }) {
  const configs = {
    success: {
      bg: 'bg-gradient-to-r from-green-600 to-emerald-600',
      icon: CheckCircleIcon,
    },
    error: {
      bg: 'bg-gradient-to-r from-red-600 to-rose-600',
      icon: XCircleIcon,
    },
    warning: {
      bg: 'bg-gradient-to-r from-amber-500 to-orange-500',
      icon: ExclamationTriangleIcon,
    },
    info: {
      bg: 'bg-gradient-to-r from-blue-600 to-cyan-600',
      icon: InformationCircleIcon,
    },
  }

  const config = configs[snackbar.type]
  const Icon = config.icon

  return (
    <div
      className={`
        pointer-events-auto flex items-start gap-3 px-5 py-4 rounded-2xl shadow-2xl
        ${config.bg} text-white font-medium
        animate-snackbar-in
        ${snackbar.exiting ? 'animate-snackbar-out' : ''}
        backdrop-blur-xl border border-white/20
        min-w-[280px] max-w-[500px] w-fit break-words whitespace-normal text-sm leading-relaxed
      `}
      style={{
        animationDelay: `${index * 50}ms`,
      }}
    >
      <Icon className="w-5 h-5 flex-shrink-0 mt-0.5" />
      <span className="flex-1">{snackbar.message}</span>
      <button
        onClick={onDismiss}
        className="flex-shrink-0 p-1 hover:bg-white/20 rounded-full transition-colors mt-0.5"
      >
        <XMarkIcon className="w-4 h-4" />
      </button>
    </div>
  )
}


