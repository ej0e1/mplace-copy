import dotenv from 'dotenv'
dotenv.config()

import express from 'express'
import helmet from 'helmet'
import path from 'path'
// Removed cors import


import { generalRateLimiter } from './middleware/security'
import { softAuthenticate } from './middleware/softAuthenticate'
import authRoutes from './routes/auth'
import productRoutes from './routes/products'
import cartRoutes from './routes/cart'
import orderRoutes from './routes/orders'
import walletRoutes from './routes/wallet'
import adminRoutes from './routes/admin'
import categoryRoutes from './routes/categories'
import stripeRoutes from './routes/stripe'
import dashboardRoutes from './routes/dashboard'
import sellerRoutes from './routes/seller'
import libraryRoutes from './routes/library'
import withdrawalRoutes from './routes/withdrawals'
import referralRoutes from './routes/referrals'
import disputeRoutes from './routes/disputes'
import exchangeRateRoutes from './routes/exchangeRates'
import productKeyRoutes from './routes/productKeys'
import sellerApplicationRoutes from './routes/sellerApplications'
import webhookRoutes from './routes/webhook'
import configRoutes from './routes/config'
import toyyibpayRoutes from './routes/toyyibpay'
import toyyibpayCallbackRoutes from './routes/toyyibpayCallback'
import senangpayRoutes from './routes/senangpay'
import paymentGatewayRoutes from './routes/paymentGateways'
import announcementRoutes from './routes/announcement'
import { startUnpaidOrderCancellationJob } from './jobs/cancelUnpaidOrders'
import reviewsRoutes from './routes/reviews'
import { startReviewReminderJob } from './jobs/reviewReminderJob'
import legalRoutes from './routes/legal'

dotenv.config()

const app = express()
const PORT = parseInt(process.env.PORT || '3001', 10)

// 1. Trust Railway's proxy (Essential for rate limiting to work with user IPs)
app.set('trust proxy', 1)


// 2. Logging and Environment Check
console.log('--- Server Start Configuration ---')
console.log('FRONTEND_URL:', process.env.FRONTEND_URL)
console.log('NODE_ENV:', process.env.NODE_ENV)
console.log('PORT:', PORT)
console.log('----------------------------------')

app.set('view engine', 'ejs')
app.set('views', path.resolve(process.cwd(), 'views'))
app.use(express.static(path.resolve(process.cwd(), 'public')))

// 3. Manual CORS Middleware (Handles regular requests and preflights)
app.use((req, res, next) => {
  const origin = req.headers.origin || process.env.FRONTEND_URL || 'http://localhost:3000'

  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Stripe-Signature')
  res.setHeader('Access-Control-Max-Age', '600') // Cache preflight for 10 minutes

  if (req.method === 'OPTIONS') {
    return res.status(204).end()
  }
  next()
})

// 4. Webhook Routes (Must be before JSON parser if raw body is needed)
app.use('/api/stripe/webhook', webhookRoutes)

// 5. Security Headers (Helmet)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://js.stripe.com"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      fontSrc: ["'self'", "data:"],
      connectSrc: ["'self'", "https://api.stripe.com", "https://api.exchangerate-api.com"],
      frameSrc: ["https://js.stripe.com"],
    },
  },
  crossOriginEmbedderPolicy: false,
}))


// Request size limits
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))


// Add request logging middleware (before routes)
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`)
  next()
})

// Health check endpoint (BEFORE rate limiting)
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Marketplace API is running', timestamp: new Date().toISOString() })
})

// Public legal pages
app.use('/', legalRoutes)

// 5. Soft Authentication (Sets req.userId for rate limiting, but doesn't block)
app.use('/api', softAuthenticate)

// 6. Apply general rate limiting to all API routes (except health check)
app.use('/api', (req, res, next) => {
  if (req.path === '/health') {
    return next()
  }
  return generalRateLimiter(req, res, next)
})


// Routes (AFTER rate limiter)
app.use('/api/auth', authRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/products', productRoutes)
app.use('/api/cart', cartRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/wallet', walletRoutes)
app.use('/api/admin/announcement', announcementRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/categories', categoryRoutes)
// Webhook route is mounted earlier to bypass JSON parsing
app.use('/api/stripe', stripeRoutes)
app.use('/api/seller', sellerRoutes)
app.use('/api/library', libraryRoutes)
app.use('/api/withdrawals', withdrawalRoutes)
app.use('/api/referrals', referralRoutes)
app.use('/api/disputes', disputeRoutes)
app.use('/api/exchange', exchangeRateRoutes)
app.use('/api', productKeyRoutes)
app.use('/api/seller-applications', sellerApplicationRoutes)
app.use('/api/config', configRoutes)
app.use('/api/toyyibpay', toyyibpayRoutes)
app.use('/api/toyyibpay/callback', toyyibpayCallbackRoutes)
app.use('/api/payment/senangpay', senangpayRoutes)
app.use('/api/payment-gateways', paymentGatewayRoutes)
app.use('/api/reviews', reviewsRoutes)

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' })
})

// Global error handler (must be last)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err)

  // Don't expose error details in production
  const isDevelopment = process.env.NODE_ENV === 'development'

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(isDevelopment && { stack: err.stack }),
  })
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${PORT}`)
  console.log(`📡 Accessible at http://localhost:${PORT} or http://YOUR_SERVER_IP:${PORT}`)
  console.log(`🌐 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`)
  console.log(`🔒 Security: Helmet, Rate Limiting, Input Validation enabled`)
  startUnpaidOrderCancellationJob()
  startReviewReminderJob()
  console.log('⏱️ Unpaid order timeout job started (every 5 minutes)')
  console.log('📝 Review reminder job started (every 6 hours)')
})

