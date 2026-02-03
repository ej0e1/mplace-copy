import { create } from 'zustand'

interface UIState {
    isLoginOpen: boolean
    isRegisterOpen: boolean
    isResetPasswordOpen: boolean
    openLogin: () => void
    openRegister: () => void
    openResetPassword: () => void
    closeAll: () => void
}

export const useUIStore = create<UIState>((set) => ({
    isLoginOpen: false,
    isRegisterOpen: false,
    isResetPasswordOpen: false,
    openLogin: () => set({ isLoginOpen: true, isRegisterOpen: false, isResetPasswordOpen: false }),
    openRegister: () => set({ isLoginOpen: false, isRegisterOpen: true, isResetPasswordOpen: false }),
    openResetPassword: () => set({ isLoginOpen: false, isRegisterOpen: false, isResetPasswordOpen: true }),
    closeAll: () => set({ isLoginOpen: false, isRegisterOpen: false, isResetPasswordOpen: false }),
}))
