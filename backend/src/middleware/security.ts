import { Request, Response, NextFunction } from 'express'
import rateLimit from 'express-rate-limit'

// Helper to ensure CORS headers are set on rate limit responses
const rateLimitHandler = (req: Request, res: Response) => {
  const origin = req.headers.origin || process.env.FRONTEND_URL || 'http://localhost:3000'
  console.warn(`[RateLimit] 429 blocked request: ${req.method} ${req.path} | User: ${req.userId || 'Guest'} | IP: ${req.ip}`)

  // CORS Headers are MANDATORY even on errors
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  res.status(429).json({
    error: 'Too many requests, please try again later.',
    retryAfter: res.getHeader('Retry-After')
  })
}

const skipOptions = (req: Request) => req.method === 'OPTIONS'

// Key generator prioritizes User ID over IP to avoid punishing multiple users behind one NAT/Proxy
const keyGenerator = (req: Request) => {
  return req.userId || req.ip || 'unknown'
}

// Rate limiting configurations
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500, // Reasonable for auth
  message: { error: 'Too many authentication attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: skipOptions,
  keyGenerator,
  handler: rateLimitHandler
})

export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5000, // High but stable for general API
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipOptions,
  keyGenerator,
  handler: rateLimitHandler
})

export const strictRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipOptions,
  keyGenerator,
  handler: rateLimitHandler
})

// Input sanitization middleware
export const sanitizeInput = (req: Request, res: Response, next: NextFunction) => {
  // Recursively sanitize strings in request body
  const sanitize = (obj: any): any => {
    if (typeof obj === 'string') {
      // Remove potentially dangerous characters
      return obj
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '')
        .trim()
    }
    if (Array.isArray(obj)) {
      return obj.map(sanitize)
    }
    if (obj && typeof obj === 'object') {
      const sanitized: any = {}
      for (const key in obj) {
        sanitized[key] = sanitize(obj[key])
      }
      return sanitized
    }
    return obj
  }

  if (req.body) {
    req.body = sanitize(req.body)
  }
  if (req.query) {
    req.query = sanitize(req.query) as any
  }
  if (req.params) {
    req.params = sanitize(req.params) as any
  }

  next()
}

// Request size limit middleware
export const requestSizeLimiter = (maxSize: string = '10mb') => {
  return (req: Request, res: Response, next: NextFunction) => {
    const contentLength = req.headers['content-length']
    if (contentLength) {
      const sizeInMB = parseInt(contentLength) / (1024 * 1024)
      const maxSizeMB = parseFloat(maxSize.replace('mb', ''))
      if (sizeInMB > maxSizeMB) {
        return res.status(413).json({ error: 'Request entity too large' })
      }
    }
    next()
  }
}

// Security headers middleware
export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY')
  // Prevent MIME type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff')
  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block')
  // Strict transport security (HTTPS only)
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  // Content Security Policy
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://api.stripe.com https://api.exchangerate-api.com; frame-src https://js.stripe.com;"
  )
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  // Permissions policy
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()')

  next()
}

// Error handler that doesn't expose sensitive information
export const secureErrorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error('Error:', err)

  // Don't expose error details in production
  const isDevelopment = process.env.NODE_ENV === 'development'

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation error',
      details: isDevelopment ? err.message : undefined,
    })
  }

  if (err.name === 'UnauthorizedError' || err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Authentication failed' })
  }

  if (err.code === 'P2002') {
    return res.status(400).json({ error: 'Duplicate entry' })
  }

  // Generic error response
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(isDevelopment && { stack: err.stack }),
  })
}
