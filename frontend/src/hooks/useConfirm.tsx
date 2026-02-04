'use client'

import { createContext, useContext, useState, useCallback, useRef, ReactNode } from 'react'
import GlobalConfirmModal from '@/src/components/GlobalConfirmModal'

// Variant types for the confirmation modal
export type ConfirmVariant = 'info' | 'success' | 'warning' | 'danger'

// Options passed to confirmAction
export interface ConfirmOptions {
    title: string
    description?: string
    variant?: ConfirmVariant
    confirmText?: string
    cancelText?: string
    requireInput?: boolean
    inputLabel?: string
    inputPlaceholder?: string
    inputType?: 'text' | 'textarea'
}

// Result returned from confirmAction
export interface ConfirmResult {
    confirmed: boolean
    inputValue?: string
}

// Internal state for the modal
interface ConfirmState extends ConfirmOptions {
    isOpen: boolean
    isLoading: boolean
    error: string | null
    inputValue: string
}

// Context type
interface ConfirmContextType {
    confirmAction: (options: ConfirmOptions) => Promise<ConfirmResult>
}

const ConfirmContext = createContext<ConfirmContextType | null>(null)

// Hook to use the confirm system
export function useConfirm() {
    const context = useContext(ConfirmContext)
    if (!context) {
        throw new Error('useConfirm must be used within a ConfirmProvider')
    }
    return context
}

// Default state
const defaultState: ConfirmState = {
    isOpen: false,
    isLoading: false,
    error: null,
    inputValue: '',
    title: '',
    description: '',
    variant: 'info',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    requireInput: false,
    inputLabel: '',
    inputPlaceholder: '',
    inputType: 'textarea',
}

// Provider component
export function ConfirmProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<ConfirmState>(defaultState)

    // Store resolve function for the promise
    const resolveRef = useRef<((result: ConfirmResult) => void) | null>(null)
    const resetTimeoutRef = useRef<NodeJS.Timeout | null>(null)

    // Main API function - returns a promise that resolves when user confirms/cancels
    const confirmAction = useCallback((options: ConfirmOptions): Promise<ConfirmResult> => {
        // Clear any pending reset
        if (resetTimeoutRef.current) {
            clearTimeout(resetTimeoutRef.current)
            resetTimeoutRef.current = null
        }

        return new Promise((resolve) => {
            resolveRef.current = resolve
            setState({
                ...defaultState,
                ...options,
                isOpen: true,
            })
        })
    }, [])

    // Handle confirm button click
    const handleConfirm = useCallback(() => {
        const { requireInput, inputValue } = state

        // Validate required input
        if (requireInput && !inputValue.trim()) {
            setState(prev => ({ ...prev, error: 'This field is required' }))
            return
        }

        // Resolve the promise and start closing
        if (resolveRef.current) {
            resolveRef.current({ confirmed: true, inputValue: inputValue.trim() || undefined })
            resolveRef.current = null
        }

        // Close modal but keep metadata for animation
        setState(prev => ({ ...prev, isOpen: false }))

        // Reset state after delay for animation
        if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current)
        resetTimeoutRef.current = setTimeout(() => {
            setState(defaultState)
            resetTimeoutRef.current = null
        }, 500) // Longer delay to be safe
    }, [state])

    // Handle cancel/close
    const handleClose = useCallback(() => {
        if (state.isLoading) return // Don't close while loading

        if (resolveRef.current) {
            resolveRef.current({ confirmed: false })
            resolveRef.current = null
        }

        // Close modal but keep metadata for animation
        setState(prev => ({ ...prev, isOpen: false }))

        if (resetTimeoutRef.current) clearTimeout(resetTimeoutRef.current)
        resetTimeoutRef.current = setTimeout(() => {
            setState(defaultState)
            resetTimeoutRef.current = null
        }, 500)
    }, [state.isLoading])

    // Handle input change
    const handleInputChange = useCallback((value: string) => {
        setState(prev => ({ ...prev, inputValue: value, error: null }))
    }, [])

    return (
        <ConfirmContext.Provider value={{ confirmAction }}>
            {children}
            <GlobalConfirmModal
                isOpen={state.isOpen}
                onClose={handleClose}
                onConfirm={handleConfirm}
                onInputChange={handleInputChange}
                title={state.title}
                description={state.description}
                variant={state.variant || 'info'}
                confirmText={state.confirmText}
                cancelText={state.cancelText}
                isLoading={state.isLoading}
                error={state.error}
                requireInput={state.requireInput}
                inputLabel={state.inputLabel}
                inputPlaceholder={state.inputPlaceholder}
                inputType={state.inputType}
                inputValue={state.inputValue}
            />
        </ConfirmContext.Provider>
    )
}
