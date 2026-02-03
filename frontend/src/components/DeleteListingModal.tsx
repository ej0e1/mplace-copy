'use client'

import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { ExclamationTriangleIcon, TrashIcon } from '@heroicons/react/24/outline'

interface DeleteListingModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: () => void
    productTitle: string
    validationErrors?: string[]
    isLoading?: boolean
}

export default function DeleteListingModal({
    isOpen,
    onClose,
    onConfirm,
    productTitle,
    validationErrors = [],
    isLoading = false,
}: DeleteListingModalProps) {
    const hasErrors = validationErrors.length > 0
    const canDelete = !hasErrors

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
                            <Dialog.Panel className="relative transform overflow-hidden rounded-lg bg-gray-800 border border-gray-700 px-4 pb-4 pt-5 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:p-6">
                                <div>
                                    <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${hasErrors ? 'bg-yellow-900/20' : 'bg-red-900/20'
                                        }`}>
                                        {hasErrors ? (
                                            <ExclamationTriangleIcon className="h-6 w-6 text-yellow-400" aria-hidden="true" />
                                        ) : (
                                            <TrashIcon className="h-6 w-6 text-red-400" aria-hidden="true" />
                                        )}
                                    </div>
                                    <div className="mt-3 text-center sm:mt-5">
                                        <Dialog.Title as="h3" className="text-lg font-semibold leading-6 text-white">
                                            {hasErrors ? 'Cannot Delete Listing' : '🗑️ Delete Listing'}
                                        </Dialog.Title>
                                        <div className="mt-2">
                                            {hasErrors ? (
                                                <div className="space-y-3">
                                                    <p className="text-sm text-gray-300">
                                                        This listing cannot be deleted for the following reasons:
                                                    </p>
                                                    <ul className="text-left space-y-2 bg-gray-900/50 rounded-lg p-4 border border-yellow-500/20">
                                                        {validationErrors.map((reason, index) => (
                                                            <li key={index} className="text-sm text-yellow-200 flex items-start">
                                                                <span className="mr-2 mt-0.5">•</span>
                                                                <span>{reason}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                    <p className="text-xs text-gray-400 mt-3">
                                                        Please resolve these issues before attempting to delete this listing.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="space-y-2">
                                                    <p className="text-sm text-gray-300">
                                                        Are you sure you want to delete <span className="font-semibold text-white">"{productTitle}"</span>?
                                                    </p>
                                                    <p className="text-xs text-gray-400">
                                                        This product will be removed from sale. Existing orders will not be affected.
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-5 sm:mt-6 sm:grid sm:grid-flow-row-dense sm:grid-cols-2 sm:gap-3">
                                    <button
                                        type="button"
                                        className={`inline-flex w-full justify-center rounded-md px-3 py-2 text-sm font-semibold shadow-sm sm:col-start-2 ${canDelete
                                                ? 'bg-red-600 text-white hover:bg-red-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600'
                                                : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                                            }`}
                                        onClick={onConfirm}
                                        disabled={!canDelete || isLoading}
                                    >
                                        {isLoading ? 'Deleting...' : 'Delete Listing'}
                                    </button>
                                    <button
                                        type="button"
                                        className="mt-3 inline-flex w-full justify-center rounded-md bg-gray-700 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gray-600 sm:col-start-1 sm:mt-0"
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
