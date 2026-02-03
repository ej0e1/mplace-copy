'use client'

import { Fragment, useState, useEffect } from 'react'
import { Dialog, Transition, RadioGroup } from '@headlessui/react'
import { ExclamationTriangleIcon, TrashIcon, ArchiveBoxIcon, FireIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'

interface DeleteListingModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: (mode: 'archive' | 'permanent') => void
    productTitle: string
    validationErrors?: string[]
    isLoading?: boolean
    isAdmin?: boolean
    orderCount?: number
}

export default function DeleteListingModal({
    isOpen,
    onClose,
    onConfirm,
    productTitle,
    validationErrors = [],
    isLoading = false,
    isAdmin = false,
    orderCount = 0
}: DeleteListingModalProps) {
    const [mode, setMode] = useState<'archive' | 'permanent'>('archive')

    // Reset mode to archive when opening
    useEffect(() => {
        if (isOpen) setMode('archive')
    }, [isOpen])

    const hasErrors = validationErrors.length > 0
    const canDelete = !hasErrors
    const isPermanentDisabled = !isAdmin && orderCount > 0

    const modes = [
        {
            id: 'archive',
            name: 'Archive (Recommended)',
            description: 'Hides listing from store but keeps history for orders/disputes.',
            icon: ArchiveBoxIcon,
            color: 'text-blue-400',
            bgColor: 'bg-blue-500/10',
            borderColor: 'border-blue-500/20'
        },
        {
            id: 'permanent',
            name: 'Permanent Delete',
            description: isPermanentDisabled
                ? 'Only available for products with no sales history.'
                : 'Completely wipes listing and all associated keys. Irreversible.',
            icon: FireIcon,
            color: isPermanentDisabled ? 'text-gray-500' : 'text-red-400',
            bgColor: isPermanentDisabled ? 'bg-gray-500/5' : 'bg-red-500/10',
            borderColor: isPermanentDisabled ? 'border-gray-500/10' : 'border-red-500/20',
            disabled: isPermanentDisabled
        }
    ]

    return (
        <Transition.Root show={isOpen} as={Fragment}>
            <Dialog as="div" className="relative z-50" onClose={onClose}>
                <Transition.Child
                    as={Fragment}
                    enter="ease-out duration-300"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm transition-opacity" />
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
                            <Dialog.Panel className="relative transform overflow-hidden rounded-2xl bg-gray-800 border border-gray-700 px-4 pb-4 pt-5 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-xl sm:p-6">
                                <div>
                                    <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${hasErrors ? 'bg-yellow-900/20' : 'bg-red-900/20'
                                        }`}>
                                        {hasErrors ? (
                                            <ExclamationTriangleIcon className="h-8 w-8 text-yellow-500" aria-hidden="true" />
                                        ) : (
                                            <TrashIcon className="h-8 w-8 text-red-500" aria-hidden="true" />
                                        )}
                                    </div>
                                    <div className="mt-4 text-center sm:mt-5">
                                        <Dialog.Title as="h3" className="text-xl font-bold leading-6 text-white">
                                            {hasErrors ? 'Cannot Delete Listing' : 'Delete Listing'}
                                        </Dialog.Title>
                                        <div className="mt-3">
                                            {hasErrors ? (
                                                <div className="space-y-4">
                                                    <p className="text-sm text-gray-300">
                                                        This listing cannot be deleted for the following reasons:
                                                    </p>
                                                    <ul className="text-left space-y-2 bg-gray-900/50 rounded-xl p-4 border border-yellow-500/20">
                                                        {validationErrors.map((reason, index) => (
                                                            <li key={index} className="text-sm text-yellow-200 flex items-start">
                                                                <span className="mr-3 mt-1 w-1.5 h-1.5 rounded-full bg-yellow-500 flex-shrink-0" />
                                                                <span>{reason}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            ) : (
                                                <div className="space-y-6">
                                                    <div className="bg-white/5 rounded-xl p-4 border border-card-border">
                                                        <p className="text-sm text-gray-400 mb-1">Product</p>
                                                        <p className="text-lg font-semibold text-white">"{productTitle}"</p>
                                                    </div>

                                                    <div className="text-left">
                                                        <label className="text-sm font-medium text-gray-300 mb-3 block">Choose Deletion Mode</label>
                                                        <RadioGroup value={mode} onChange={setMode} className="space-y-3">
                                                            {modes.map((m) => (
                                                                <RadioGroup.Option
                                                                    key={m.id}
                                                                    value={m.id}
                                                                    disabled={m.disabled}
                                                                    className={({ checked, disabled }) =>
                                                                        `relative flex cursor-pointer rounded-xl border-2 p-4 focus:outline-none transition-all ${checked
                                                                            ? 'border-purple-600 bg-purple-600/10'
                                                                            : disabled
                                                                                ? 'border-gray-700 bg-gray-800/50 cursor-not-allowed'
                                                                                : 'border-card-border bg-black/20 hover:border-gray-600'
                                                                        }`
                                                                    }
                                                                >
                                                                    {({ checked, disabled }) => (
                                                                        <div className="flex items-center justify-between w-full">
                                                                            <div className="flex items-center gap-4">
                                                                                <div className={`p-2 rounded-lg ${m.bgColor}`}>
                                                                                    <m.icon className={`h-6 w-6 ${m.color}`} />
                                                                                </div>
                                                                                <div className="text-sm">
                                                                                    <RadioGroup.Label as="p" className={`font-bold ${checked ? 'text-white' : disabled ? 'text-gray-500' : 'text-gray-200'}`}>
                                                                                        {m.name}
                                                                                    </RadioGroup.Label>
                                                                                    <RadioGroup.Description as="p" className={`mt-0.5 ${disabled ? 'text-gray-600' : 'text-gray-400'}`}>
                                                                                        {m.description}
                                                                                    </RadioGroup.Description>
                                                                                </div>
                                                                            </div>
                                                                            {checked && (
                                                                                <div className="text-purple-500">
                                                                                    <ShieldCheckIcon className="h-6 w-6" />
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </RadioGroup.Option>
                                                            ))}
                                                        </RadioGroup>
                                                    </div>

                                                    {isAdmin && mode === 'permanent' && orderCount > 0 && (
                                                        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex gap-3 items-start text-left">
                                                            <ExclamationTriangleIcon className="h-5 w-5 text-red-400 mt-0.5" />
                                                            <div>
                                                                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">Admin Override Active</p>
                                                                <p className="text-xs text-red-300">This product has {orderCount} sales. Permanent deletion will wipe associated order details to bypass database constraints.</p>
                                                            </div>
                                                        </div>
                                                    )}
                                                    {!isAdmin && mode === 'permanent' && orderCount > 0 && (
                                                        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex gap-3 items-start text-left">
                                                            <ExclamationTriangleIcon className="h-5 w-5 text-red-400 mt-0.5" />
                                                            <div>
                                                                <p className="text-xs font-bold text-red-400 uppercase tracking-wider">Permanent Deletion Blocked</p>
                                                                <p className="text-xs text-red-300">This product has {orderCount} sales. Permanent deletion is disabled to preserve order history. Please use Archive instead.</p>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!isAdmin && mode === 'permanent' && (
                                                        <div className="p-3 bg-orange-500/10 border border-orange-500/30 rounded-lg flex gap-3 items-start text-left">
                                                            <TrashIcon className="h-5 w-5 text-orange-400 mt-0.5" />
                                                            <p className="text-xs text-orange-300">This will remove all stock, keys, and images. This cannot be undone.</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-8 flex flex-col sm:flex-row-reverse gap-3">
                                    <button
                                        type="button"
                                        className={`flex-1 justify-center rounded-xl px-4 py-3 text-sm font-bold shadow-sm transition-all ${canDelete
                                            ? mode === 'permanent'
                                                ? 'bg-red-600 text-white hover:bg-red-500 focus-visible:outline-red-600'
                                                : 'bg-blue-600 text-white hover:bg-blue-500 focus-visible:outline-blue-600'
                                            : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                                            }`}
                                        onClick={() => onConfirm(mode)}
                                        disabled={!canDelete || isLoading}
                                    >
                                        {isLoading ? 'Processing...' : mode === 'permanent' ? 'Permanently Delete' : 'Archive Listing'}
                                    </button>
                                    <button
                                        type="button"
                                        className="flex-1 justify-center rounded-xl bg-gray-700/50 px-4 py-3 text-sm font-bold text-gray-300 shadow-sm hover:bg-gray-700 hover:text-white transition-all border border-card-border"
                                        onClick={onClose}
                                        disabled={isLoading}
                                    >
                                        Cancel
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
