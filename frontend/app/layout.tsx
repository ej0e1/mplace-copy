import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from './providers'
import AuthModals from '@/src/components/auth/AuthModals'

export const metadata: Metadata = {
  title: 'Digital Marketplace',
  description: 'Buy and sell digital products',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0d0d1a',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">
        <Providers>
          <AuthModals />
          {children}
        </Providers>
      </body>
    </html>
  )
}
