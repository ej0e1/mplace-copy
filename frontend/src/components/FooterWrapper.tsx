'use client'

import { usePathname } from 'next/navigation'
import Footer from './Footer'

export default function FooterWrapper() {
    const pathname = usePathname()

    // Do not show footer on admin pages
    const isAdminPage = pathname?.startsWith('/admin')

    if (isAdminPage) {
        return null
    }

    return <Footer />
}
