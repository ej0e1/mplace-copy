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
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 pointer-events-none">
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
        pointer-events-auto flex items-center gap-3 px-5 py-3 rounded-full shadow-2xl
        ${config.bg} text-white font-medium
        animate-snackbar-in
        ${snackbar.exiting ? 'animate-snackbar-out' : ''}
        backdrop-blur-xl border border-white/20
        min-w-[200px] max-w-[90vw] sm:max-w-md
      `}
      style={{
        animationDelay: `${index * 50}ms`,
      }}
    >
      <Icon className="w-5 h-5 flex-shrink-0" />
      <span className="flex-1 text-sm sm:text-base truncate">{snackbar.message}</span>
      <button
        onClick={onDismiss}
        className="flex-shrink-0 p-1 hover:bg-white/20 rounded-full transition-colors"
      >
        <XMarkIcon className="w-4 h-4" />
      </button>
    </div>
  )
}

// Confirmation Modal Component
interface ConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  type?: 'danger' | 'warning' | 'info'
  loading?: boolean
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
  loading = false,
}: ConfirmModalProps) {
  if (!isOpen) return null

  const buttonColors = {
    danger: 'bg-red-600 hover:bg-red-700',
    warning: 'bg-amber-500 hover:bg-amber-600',
    info: 'bg-blue-600 hover:bg-blue-700',
  }

  const iconColors = {
    danger: 'text-red-400 bg-red-500/20',
    warning: 'text-amber-400 bg-amber-500/20',
    info: 'text-blue-400 bg-blue-500/20',
  }

  const icons = {
    danger: XCircleIcon,
    warning: ExclamationTriangleIcon,
    info: InformationCircleIcon,
  }

  const Icon = icons[type]

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-fade-in">
      <div className="glass rounded-2xl border border-white/10 max-w-md w-full p-6 animate-modal-in shadow-2xl">
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-full ${iconColors[type]} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
            <p className="text-gray-400">{message}</p>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-3 border border-white/20 rounded-xl hover:bg-white/5 transition-all disabled:opacity-50 font-medium"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 py-3 ${buttonColors[type]} rounded-xl font-medium transition-all disabled:opacity-50`}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Processing...
              </span>
            ) : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

// Input Modal Component
interface InputModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (value: string) => void
  title: string
  message?: string
  placeholder?: string
  submitText?: string
  cancelText?: string
  loading?: boolean
  inputType?: 'text' | 'textarea'
}

export function InputModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  message,
  placeholder = '',
  submitText = 'Submit',
  cancelText = 'Cancel',
  loading = false,
  inputType = 'text',
}: InputModalProps) {
  const [value, setValue] = useState('')

  if (!isOpen) return null

  const handleSubmit = () => {
    onSubmit(value)
    setValue('')
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-fade-in">
      <div className="glass rounded-2xl border border-white/10 max-w-md w-full p-6 animate-modal-in shadow-2xl">
        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        {message && <p className="text-gray-400 mb-4">{message}</p>}

        {inputType === 'textarea' ? (
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            rows={4}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white placeholder-gray-500 resize-none mb-4"
          />
        ) : (
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent text-white placeholder-gray-500 mb-4"
          />
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-3 border border-white/20 rounded-xl hover:bg-white/5 transition-all disabled:opacity-50 font-medium"
          >
            {cancelText}
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || !value.trim()}
            className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-black font-semibold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Processing...
              </span>
            ) : submitText}
          </button>
        </div>
      </div>
    </div>
  )
}
