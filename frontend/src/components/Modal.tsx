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
            <div className={`bg-[#0f1219] w-full ${maxWidth} rounded-2xl border border-gray-800 shadow-xl relative z-10 animate-slide-up flex flex-col overflow-hidden max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-4rem)]`}>
                <div className="absolute right-3 top-3 z-20">
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-white transition-colors p-1.5 hover:bg-white/10 rounded-lg bg-[#0f1219]/60 backdrop-blur-md"
                    >
                        <XMarkIcon className="w-5 h-5" />
                    </button>
                </div>

                <div className="overflow-y-auto w-full custom-scrollbar">
                    <div className="p-5 sm:p-7 flex flex-col">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    )
}
