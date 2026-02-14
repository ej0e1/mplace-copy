import express from 'express'
import { prisma } from '../utils/prisma'
import { getExchangeRates } from '../utils/exchangeRates'

const router = express.Router()

router.get('/public', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
    res.setHeader('Pragma', 'no-cache')
    res.setHeader('Expires', '0')
    res.setHeader('Surrogate-Control', 'no-store')

    let config = await prisma.platformConfig.findFirst()
    let announcement = await prisma.siteAnnouncement.findFirst({
      orderBy: { updatedAt: 'desc' }
    })

    if (!config) {
      config = await prisma.platformConfig.create({
        data: {
          platformFee: 5,
          referralBonus: 5,
          defaultCurrency: 'USD',
        },
      })
    }

    if (!announcement) {
      announcement = await prisma.siteAnnouncement.create({
        data: {
          enabled: true,
          text: 'Referral system is live! Earn 50% lifetime share!',
          fontSize: '14px',
          fontWeight: 'medium',
          textColor: '#d1d5db',
          backgroundColor: '#111827',
          icon: 'Gift',
          link: null,
        }
      })
    }

    res.json({
      defaultCurrency: config.defaultCurrency,
      termsContent: config.termsContent || 'Terms of Service not configured.',
      privacyContent: config.privacyContent || 'Privacy Policy not configured.',
      termsVersion: config.termsVersion,
      privacyVersion: config.privacyVersion,
      exchangeRates: await getExchangeRates(),
      announcement,
    })
  } catch (error) {
    console.error('Get public config error:', error)
    res.status(500).json({ error: 'Failed to fetch config' })
  }
})

export default router
