'use client'

import { Fragment, ReactNode } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import {
    ExclamationTriangleIcon,
    CheckCircleIcon,
    QuestionMarkCircleIcon,
    XMarkIcon
} from '@heroicons/react/24/outline'

export type ModalVariant = 'confirm' | 'danger' | 'success'

interface ConfirmModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: () => void | Promise<void>
    title: string
    description: string
    confirmText?: string
    cancelText?: string
    variant?: ModalVariant
    isLoading?: boolean
    error?: string | null
    children?: ReactNode
}

export default function ConfirmModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'confirm',
    isLoading = false,
    error = null,
    children
}: ConfirmModalProps) {

    const variantStyles = {
        confirm: {
            icon: QuestionMarkCircleIcon,
            iconColor: 'text-accent-cyan',
            iconBg: 'bg-accent-cyan/10',
            buttonBg: 'bg-accent-cyan hover:bg-accent-cyan/90 text-black',
        },
        danger: {
            icon: ExclamationTriangleIcon,
            iconColor: 'text-red-500',
            iconBg: 'bg-red-500/10',
            buttonBg: 'bg-red-600 hover:bg-red-500 text-white',
        },
        success: {
            icon: CheckCircleIcon,
            iconColor: 'text-green-500',
            iconBg: 'bg-green-500/10',
            buttonBg: 'bg-green-600 hover:bg-green-500 text-white',
        }
    }

    const { icon: Icon, iconColor, iconBg, buttonBg } = variantStyles[variant]

    return (
        <Transition.Root show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-[60]" onClose={onClose}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity" />
                </Transition.Child>

                <div className="fixed inset-0 z-10 overflow-y-auto">
                    <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
                        <Transition.Child
                            as={Fragment}
                            enter="ease-out duration-300"
                            enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
                            enterTo="opacity-100 translate-y-0 sm:scale-100"
                            leave="ease-in duration-200"
                            leaveFrom="opacity-100 translate-y-0 sm:scale-100"
                            leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
                        >
                            <Dialog.Panel className="relative transform overflow-hidden rounded-2xl bg-gray-900 border border-gray-800 px-4 pb-4 pt-5 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:p-6">
                                <div className="absolute right-0 top-0 hidden pr-4 pt-4 sm:block">
                                    <button
                                        type="button"
                                        className="rounded-md bg-transparent text-gray-400 hover:text-gray-200 focus:outline-none"
                                        onClick={onClose}
                                    >
                                        <span className="sr-only">Close</span>
                                        <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                                    </button>
                                </div>

                                <div className="sm:flex sm:items-start">
                                    <div className={`mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ${iconBg} sm:mx-0 sm:h-10 sm:w-10`}>
                                        <Icon className={`h-6 w-6 ${iconColor}`} aria-hidden="true" />
                                    </div>
                                    <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left">
                                        <Dialog.Title as="h3" className="text-xl font-bold leading-6 text-white">
                                            {title}
                                        </Dialog.Title>
                                        <div className="mt-2">
                                            <p className="text-sm text-gray-400">
                                                {description}
                                            </p>
                                        </div>
                                        {children && <div className="mt-4">{children}</div>}

                                        {error && (
                                            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                                                <p className="text-sm text-red-500">{error}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="mt-8 sm:flex sm:flex-row-reverse gap-3">
                                    <button
                                        type="button"
                                        disabled={isLoading}
                                        className={`inline-flex w-full justify-center rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition-all sm:w-auto min-w-[100px] ${buttonBg} disabled:opacity-50 disabled:cursor-not-allowed`}
                                        onClick={() => onConfirm()}
                                    >
                                        {isLoading ? (
                                            <div className="flex items-center gap-2">
                                                <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                                <span>Processing...</span>
                                            </div>
                                        ) : confirmText}
                                    </button>
                                    <button
                                        type="button"
                                        className="mt-3 inline-flex w-full justify-center rounded-xl bg-gray-800 px-4 py-2.5 text-sm font-bold text-gray-300 shadow-sm ring-1 ring-inset ring-gray-700 hover:bg-gray-700 sm:mt-0 sm:w-auto transition-all"
                                        onClick={onClose}
                                        disabled={isLoading}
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
