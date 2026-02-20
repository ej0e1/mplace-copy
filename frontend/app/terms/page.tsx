import type { Metadata } from 'next'
import LegalContentPage from '@/src/components/LegalContentPage'
import { getPublicLegalContent } from '@/src/lib/legal'

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Read Yonko.my Terms of Service.',
}

export const dynamic = 'force-dynamic'

export default async function TermsPage() {
  const { termsContent } = await getPublicLegalContent()

  return <LegalContentPage title="Terms of Service" content={termsContent} />
}

