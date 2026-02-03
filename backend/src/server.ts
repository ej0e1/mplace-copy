import dotenv from 'dotenv'
dotenv.config()

import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { generalRateLimiter } from './middleware/security'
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
import configRoutes from './routes/config'

dotenv.config()

const app = express()
const PORT = parseInt(process.env.PORT || '3001', 10)

// Trust Railway's proxy for rate limiting and IP forwarding
app.set('trust proxy', 1)

// Security: Helmet for security headers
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
  crossOriginEmbedderPolicy: false, // Allow Stripe iframes
}))

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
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

// Apply general rate limiting to all API routes (except health check)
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
app.use('/api/admin', adminRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/stripe', stripeRoutes)
app.use('/api/seller', sellerRoutes)
app.use('/api/library', libraryRoutes)
app.use('/api/withdrawals', withdrawalRoutes)
app.use('/api/referrals', referralRoutes)
app.use('/api/disputes', disputeRoutes)
app.use('/api/exchange', exchangeRateRoutes)
app.use('/api/products', productKeyRoutes)
app.use('/api/seller-applications', sellerApplicationRoutes)
app.use('/api/config', configRoutes)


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
})

