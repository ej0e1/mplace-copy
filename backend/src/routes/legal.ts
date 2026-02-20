import express from 'express'
import { pgPool } from '../utils/postgres'

const router = express.Router()

type LegalColumn = 'terms' | 'privacy'

const fallbackContent: Record<LegalColumn, string> = {
  terms: `
    <p>Our Terms of Service are currently being updated. Please check back shortly.</p>
    <p>If you need immediate assistance, contact support at <a href="/contact">Contact Support</a>.</p>
  `,
  privacy: `
    <p>Our Privacy Policy is currently being updated. Please check back shortly.</p>
    <p>If you have questions about your data, contact support at <a href="/contact">Contact Support</a>.</p>
  `,
}

async function getLatestLegalContent(column: LegalColumn): Promise<string> {
  const query = `
    SELECT ${column}
    FROM legal_content
    ORDER BY updated_at DESC, id DESC
    LIMIT 1
  `

  const result = await pgPool.query(query)
  const rowValue = result.rows[0]?.[column]

  if (typeof rowValue === 'string' && rowValue.trim().length > 0) {
    return rowValue
  }

  return fallbackContent[column]
}

async function renderLegalPage(
  res: express.Response,
  pageTitle: string,
  column: LegalColumn
) {
  try {
    const content = await getLatestLegalContent(column)
    return res.render('legal-page', {
      title: pageTitle,
      heading: pageTitle,
      content,
    })
  } catch (error) {
    console.error(`Failed to render ${column} page:`, error)
    return res.render('legal-page', {
      title: pageTitle,
      heading: pageTitle,
      content: fallbackContent[column],
    })
  }
}

router.get('/terms', async (_req, res) => {
  return renderLegalPage(res, 'Terms of Service', 'terms')
})

router.get('/privacy', async (_req, res) => {
  return renderLegalPage(res, 'Privacy Policy', 'privacy')
})

export default router
