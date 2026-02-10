import express from 'express'
import { prisma } from '../utils/prisma'
import { getExchangeRates } from '../utils/exchangeRates'

const router = express.Router()

router.get('/public', async (req, res) => {
  try {
    let config = await prisma.platformConfig.findFirst()

    if (!config) {
      config = await prisma.platformConfig.create({
        data: {
          platformFee: 5,
          referralBonus: 5,
          defaultCurrency: 'USD',
        },
      })
    }

    res.json({
      defaultCurrency: config.defaultCurrency,
      termsContent: config.termsContent || 'Terms of Service not configured.',
      privacyContent: config.privacyContent || 'Privacy Policy not configured.',
      termsVersion: config.termsVersion,
      privacyVersion: config.privacyVersion,
      exchangeRates: await getExchangeRates(),
    })
  } catch (error) {
    console.error('Get public config error:', error)
    res.status(500).json({ error: 'Failed to fetch config' })
  }
})

export default router
