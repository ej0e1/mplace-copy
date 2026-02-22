import express from 'express'
import { getExchangeRates, convertCurrency } from '../utils/exchangeRates'

const router = express.Router()

// Get all exchange rates
router.get('/rates', async (req, res) => {
  try {
    const rates = await getExchangeRates()
    res.json({ rates, base: 'provider_base' })
  } catch (error) {
    console.error('Get exchange rates error:', error)
    res.status(500).json({ error: 'Failed to fetch exchange rates' })
  }
})

// Convert currency
router.get('/convert', async (req, res) => {
  try {
    const { amount, from, to } = req.query

    if (!amount || !from || !to) {
      return res.status(400).json({ error: 'Missing required parameters: amount, from, to' })
    }

    const amountNum = parseFloat(amount as string)
    if (isNaN(amountNum)) {
      return res.status(400).json({ error: 'Invalid amount' })
    }

    const converted = await convertCurrency(amountNum, from as string, to as string)
    res.json({ 
      original: amountNum,
      converted,
      from: from as string,
      to: to as string,
    })
  } catch (error) {
    console.error('Convert currency error:', error)
    res.status(500).json({ error: 'Failed to convert currency' })
  }
})

export default router
