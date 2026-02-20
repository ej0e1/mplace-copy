import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from './providers'
import AuthModals from '@/src/components/auth/AuthModals'
import { getSiteName, getSiteUrl } from '@/src/lib/seo'
import FooterWrapper from '@/src/components/FooterWrapper'

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: getSiteName(),
    template: `%s | ${getSiteName()}`,
  },
  description: 'Buy and sell digital products securely.',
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
          <div className="main-wrapper flex min-h-screen flex-col">
            <main className="flex-1">{children}</main>
            <FooterWrapper />
          </div>
        </Providers>
      </body>
    </html>
  )
}
