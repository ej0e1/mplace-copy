'use client'

import { Fragment, useEffect, useRef } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import {
    ExclamationTriangleIcon,
    CheckCircleIcon,
    InformationCircleIcon,
    XMarkIcon
} from '@heroicons/react/24/outline'
import type { ConfirmVariant } from '@/src/hooks/useConfirm'

interface GlobalConfirmModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: () => void
    onInputChange: (value: string) => void
    title: string
    description?: string
    variant: ConfirmVariant
    confirmText?: string
    cancelText?: string
    isLoading: boolean
    error: string | null
    requireInput?: boolean
    inputLabel?: string
    inputPlaceholder?: string
    inputType?: 'text' | 'textarea'
    inputValue: string
}

// Variant configurations for icons and colors
const variantConfig = {
    info: {
        icon: InformationCircleIcon,
        iconColor: 'text-accent-cyan',
        iconBg: 'bg-accent-cyan/10',
        buttonBg: 'bg-accent-cyan hover:bg-accent-cyan/90 text-black',
        ringColor: 'focus:ring-accent-cyan',
    },
    success: {
        icon: CheckCircleIcon,
        iconColor: 'text-green-400',
        iconBg: 'bg-green-500/10',
        buttonBg: 'bg-green-600 hover:bg-green-500 text-white',
        ringColor: 'focus:ring-green-500',
    },
    warning: {
        icon: ExclamationTriangleIcon,
        iconColor: 'text-amber-400',
        iconBg: 'bg-amber-500/10',
        buttonBg: 'bg-amber-500 hover:bg-amber-400 text-black',
        ringColor: 'focus:ring-amber-500',
    },
    danger: {
        icon: ExclamationTriangleIcon,
        iconColor: 'text-red-400',
        iconBg: 'bg-red-500/10',
        buttonBg: 'bg-red-600 hover:bg-red-500 text-white',
        ringColor: 'focus:ring-red-500',
    },
}

export default function GlobalConfirmModal({
    isOpen,
    onClose,
    onConfirm,
    onInputChange,
    title,
    description,
    variant,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isLoading,
    error,
    requireInput,
    inputLabel,
    inputPlaceholder,
    inputType = 'textarea',
    inputValue,
}: GlobalConfirmModalProps) {
    const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null)
    const confirmButtonRef = useRef<HTMLButtonElement>(null)

    const config = variantConfig[variant] || variantConfig.info
    const Icon = config.icon

    // Determine if confirm button should be disabled
    const isConfirmDisabled = isLoading || (requireInput && !inputValue.trim())

    // Focus input when modal opens, otherwise focus confirm button
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                if (requireInput && inputRef.current) {
                    inputRef.current.focus()
                } else if (confirmButtonRef.current) {
                    confirmButtonRef.current.focus()
                }
            }, 50)
            return () => clearTimeout(timer)
        }
    }, [isOpen, requireInput])

    // Handle keyboard events
    useEffect(() => {
        if (!isOpen) return

        const handleKeyDown = (e: KeyboardEvent) => {
            // Enter to confirm (only if not in textarea or if ctrl+enter in textarea)
            if (e.key === 'Enter' && !isConfirmDisabled) {
                if (inputType === 'textarea' && !e.ctrlKey && !e.metaKey) {
                    return // Allow normal enter in textarea
                }
                e.preventDefault()
                onConfirm()
            }
            // Escape to cancel
            if (e.key === 'Escape' && !isLoading) {
                e.preventDefault()
                onClose()
            }
        }

        document.addEventListener('keydown', handleKeyDown)
        return () => document.removeEventListener('keydown', handleKeyDown)
    }, [isOpen, isConfirmDisabled, isLoading, onConfirm, onClose, inputType])

    return (
        <Transition.Root show={isOpen} as={Fragment}>
            <Dialog
                as="div"
                className="relative z-[200]"
                onClose={onClose}
                initialFocus={requireInput ? inputRef : confirmButtonRef}
            >
                {/* Backdrop with blur */}
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-200"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-150"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity" />
                </Transition.Child>

                <div className="fixed inset-0 z-10 overflow-y-auto">
                    <div className="flex min-h-full items-center justify-center p-4 text-center">
                        {/* Modal panel with scale animation */}
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-200"
                            enterFrom="opacity-0 scale-95"
                            enterTo="opacity-100 scale-100"
                            leave="ease-in duration-150"
                            leaveFrom="opacity-100 scale-100"
                            leaveTo="opacity-0 scale-95"
                        >
                            <Dialog.Panel className="relative w-full max-w-md transform overflow-hidden rounded-2xl bg-gray-900 border border-gray-800 p-6 text-left shadow-2xl transition-all">
                                {/* Close button */}
                                <button
                                    type="button"
                                    className="absolute right-4 top-4 rounded-lg p-1 text-gray-400 hover:text-gray-200 hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500"
                                    onClick={onClose}
                                    disabled={isLoading}
                                    aria-label="Close"
                                >
                                    <XMarkIcon className="h-5 w-5" />
                                </button>

                                {/* Icon + Title + Description */}
                                <div className="flex items-start gap-4">
                                    {/* Icon */}
                                    <div className={`flex-shrink-0 flex h-12 w-12 items-center justify-center rounded-full ${config.iconBg}`}>
                                        <Icon className={`h-6 w-6 ${config.iconColor}`} aria-hidden="true" />
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 pt-1">
                                        <Dialog.Title as="h3" className="text-lg font-bold text-white leading-6">
                                            {title}
                                        </Dialog.Title>
                                        {description && (
                                            <p className="mt-2 text-sm text-gray-400 leading-relaxed">
                                                {description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Optional Input */}
                                {requireInput && (
                                    <div className="mt-5">
                                        {inputLabel && (
                                            <label className="block text-sm font-medium mb-2 text-gray-300">
                                                {inputLabel}
                                                <span className="text-red-400 ml-1">*</span>
                                            </label>
                                        )}
                                        {inputType === 'textarea' ? (
                                            <textarea
                                                ref={inputRef as React.RefObject<HTMLTextAreaElement>}
                                                value={inputValue}
                                                onChange={(e) => onInputChange(e.target.value)}
                                                placeholder={inputPlaceholder}
                                                rows={3}
                                                disabled={isLoading}
                                                className={`w-full px-4 py-3 bg-white/5 border rounded-xl text-white placeholder-gray-500 text-sm resize-none transition-colors focus:outline-none focus:ring-2 ${config.ringColor} ${error ? 'border-red-500' : 'border-gray-700 focus:border-transparent'
                                                    }`}
                                            />
                                        ) : (
                                            <input
                                                ref={inputRef as React.RefObject<HTMLInputElement>}
                                                type="text"
                                                value={inputValue}
                                                onChange={(e) => onInputChange(e.target.value)}
                                                placeholder={inputPlaceholder}
                                                disabled={isLoading}
                                                className={`w-full px-4 py-3 bg-white/5 border rounded-xl text-white placeholder-gray-500 text-sm transition-colors focus:outline-none focus:ring-2 ${config.ringColor} ${error ? 'border-red-500' : 'border-gray-700 focus:border-transparent'
                                                    }`}
                                            />
                                        )}
                                        {inputType === 'textarea' && (
                                            <p className="mt-1 text-xs text-gray-500">
                                                Press Ctrl+Enter to confirm
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Error message */}
                                {error && (
                                    <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
                                        <p className="text-sm text-red-400">{error}</p>
                                    </div>
                                )}

                                {/* Action buttons */}
                                <div className="mt-6 flex flex-row-reverse gap-3">
                                    {/* Confirm button */}
                                    <button
                                        ref={confirmButtonRef}
                                        type="button"
                                        disabled={isConfirmDisabled}
                                        onClick={onConfirm}
                                        className={`flex-1 sm:flex-none inline-flex justify-center items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold shadow-lg transition-all ${config.buttonBg} disabled:opacity-50 disabled:cursor-not-allowed min-w-[100px]`}
                                    >
                                        {isLoading ? (
                                            <>
                                                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                <span>Processing...</span>
                                            </>
                                        ) : (
                                            confirmText
                                        )}
                                    </button>

                                    {/* Cancel button */}
                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        onClick={onClose}
                                        className="flex-1 sm:flex-none inline-flex justify-center rounded-xl bg-gray-800 px-5 py-2.5 text-sm font-bold text-gray-300 shadow-sm ring-1 ring-inset ring-gray-700 hover:bg-gray-700 transition-all disabled:opacity-50"
                                    >
                                        {cancelText}
                                    </button>
                                </div>
                            </Dialog.Panel>
                        </Transition.Child>
                    </div>
                </div>
            </Dialog>
        </Transition.Root>
    )
}
