import { getApiBaseUrl } from './seo'

type PublicConfigResponse = {
  termsContent?: string
  privacyContent?: string
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatPlainTextToHtml(input: string): string {
  const normalized = escapeHtml(input.trim())
  const paragraphs = normalized
    .split(/\n\s*\n/g)
    .map((block) => `<p>${block.replace(/\n/g, '<br />')}</p>`)
    .join('')

  return paragraphs || '<p>Content is not available right now.</p>'
}

export function normalizeLegalContent(input?: string, fallback = 'Content is not available right now.'): string {
  const raw = (input || '').trim()
  if (!raw) {
    return `<p>${escapeHtml(fallback)}</p>`
  }

  const hasHtmlTags = /<[a-z][\s\S]*>/i.test(raw)
  return hasHtmlTags ? raw : formatPlainTextToHtml(raw)
}

export async function getPublicLegalContent() {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/config/public`, {
      cache: 'no-store',
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch config: ${response.status}`)
    }

    const data = (await response.json()) as PublicConfigResponse
    return {
      termsContent: normalizeLegalContent(
        data.termsContent,
        'Terms of Service are not configured yet.'
      ),
      privacyContent: normalizeLegalContent(
        data.privacyContent,
        'Privacy Policy is not configured yet.'
      ),
    }
  } catch (error) {
    console.error('Failed to load legal content:', error)
    return {
      termsContent: normalizeLegalContent(undefined, 'Terms of Service are not available right now.'),
      privacyContent: normalizeLegalContent(undefined, 'Privacy Policy is not available right now.'),
    }
  }
}

