import type { Metadata } from 'next'
import LegalContentPage from '@/src/components/LegalContentPage'
import { getPublicLegalContent } from '@/src/lib/legal'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Read Yonko.my Privacy Policy.',
}

export const dynamic = 'force-dynamic'

export default async function PrivacyPage() {
  const { privacyContent } = await getPublicLegalContent()

  return <LegalContentPage title="Privacy Policy" content={privacyContent} />
}

