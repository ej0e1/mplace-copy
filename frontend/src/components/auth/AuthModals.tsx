'use client'

import LoginModal from './LoginModal'
import RegisterModal from './RegisterModal'
import ResetPasswordModal from './ResetPasswordModal'

export default function AuthModals() {
    return (
        <>
            <LoginModal />
            <RegisterModal />
            <ResetPasswordModal />
        </>
    )
}
