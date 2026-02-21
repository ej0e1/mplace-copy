'use client'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { useEffect } from 'react'

interface ModalProps {
    isOpen: boolean
    onClose: () => void
    children: React.ReactNode
    maxWidth?: string
}

export default function Modal({ isOpen, onClose, children, maxWidth = 'max-w-md' }: ModalProps) {
    useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        if (isOpen) {
            window.addEventListener('keydown', handleEsc)
            document.body.style.overflow = 'hidden'
        }
        return () => {
            window.removeEventListener('keydown', handleEsc)
            document.body.style.overflow = 'unset'
        }
    }, [isOpen, onClose])

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="fixed inset-0" onClick={onClose} />
            <div className={`bg-[#0f1219] w-full ${maxWidth} rounded-2xl border border-gray-800 shadow-2xl relative z-10 animate-slide-up flex flex-col overflow-hidden`}>
                <button
                    onClick={onClose}
                    className="absolute right-4 top-4 text-gray-400 hover:text-white transition-colors p-1 hover:bg-white/10 rounded-lg z-20"
                >
                    <XMarkIcon className="w-5 h-5" />
                </button>

                <div className="p-6 sm:p-8 overflow-y-auto max-h-[90vh]">
                    {children}
                </div>
            </div>
        </div>
    )
}
