import express from 'express'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { body, validationResult } from 'express-validator'
import { sendEmail } from '../services/mailService'
import { prisma } from '../utils/prisma'
import { authenticate, AuthRequest } from '../middleware/auth'
import { authRateLimiter, sanitizeInput } from '../middleware/security'
import crypto from 'crypto'

const router = express.Router()

function normalizePhoneNumber(raw?: string | null): string | null {
  const value = (raw || '').trim()
  if (!value) return null

  // Prefer explicit international format first.
  const international = parsePhoneNumberFromString(value)
  if (international?.isValid()) {
    return international.format('E.164')
  }

  // Fallback for local numbers entered without country code.
  const localMy = parsePhoneNumberFromString(value, 'MY')
  if (localMy?.isValid()) {
    return localMy.format('E.164')
  }

  return null
}

// Register
router.post(
  '/register',
  authRateLimiter,
  sanitizeInput,
  [
    body('email').isEmail().normalizeEmail().isLength({ max: 255 }),
    body('password')
      .isLength({ min: 8 })
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'i')
      .withMessage('Password must be at least 8 characters and contain uppercase, lowercase, and number'),
    body('firstName').trim().notEmpty().isLength({ max: 100 }).escape(),
    body('lastName').trim().notEmpty().isLength({ max: 100 }).escape(),
    body('referralCode').optional().trim().isLength({ max: 50 }),
    body('acceptedTermsVersion').isString().notEmpty().withMessage('Terms version is required'),
    body('acceptedPrivacyVersion').isString().notEmpty().withMessage('Privacy version is required'),
    body('acceptedMarketingEmails').optional().isBoolean(),
    body('phoneNumber').optional().trim().custom((value) => {
      if (!value) return true
      if (normalizePhoneNumber(value)) return true
      throw new Error('Invalid international phone number format')
    }),
  ],
  async (req, res) => {
    try {
      console.log('Register request received:', { email: req.body.email, firstName: req.body.firstName })

      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        console.log('Validation errors:', errors.array())
        return res.status(400).json({ errors: errors.array() })
      }

      const { email, password, firstName, lastName, referralCode, phoneNumber } = req.body

      // Check if JWT_SECRET is set
      if (!process.env.JWT_SECRET) {
        console.error('JWT_SECRET is not set in environment variables')
        return res.status(500).json({ error: 'Server configuration error: JWT_SECRET missing' })
      }

      console.log('Checking for existing user...')
      const existingUser = await prisma.user.findUnique({
        where: { email },
      })

      if (existingUser) {
        console.log('Email already exists:', email)
        return res.status(400).json({ error: 'Email already registered' })
      }

      console.log('Email is available, creating user...')

      // Fetch system default currency
      const platformConfig = await prisma.platformConfig.findFirst({
        select: { defaultCurrency: true }
      })
      const systemCurrency = platformConfig?.defaultCurrency || 'USD'


      const hashedPassword = await bcrypt.hash(password, 10)
      const userReferralCode = crypto.randomBytes(8).toString('hex').toUpperCase()

      // Handle referral if provided
      let referrerId = null
      if (referralCode) {
        const referrer = await prisma.user.findFirst({
          where: {
            referralCode: referralCode,
          },
        })
        if (referrer) {
          referrerId = referrer.id
        }
      }

      // Generate Email Verification Token
      const verificationToken = crypto.randomBytes(32).toString('hex')
      const verificationTokenHash = crypto
        .createHash('sha256')
        .update(verificationToken)
        .digest('hex')
      const verificationExpires = new Date(Date.now() + 3600000) // 1 hour

      console.log('Creating user in database...')
      const user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          firstName,
          lastName,
          referralCode: userReferralCode,
          referredBy: referrerId,
          acceptedTermsVersion: req.body.acceptedTermsVersion,
          acceptedPrivacyVersion: req.body.acceptedPrivacyVersion,
          acceptedTermsAt: new Date(),
          acceptedPrivacyAt: new Date(),

          phoneNumber: normalizePhoneNumber(phoneNumber),

          isEmailVerified: false,
          emailVerificationToken: verificationTokenHash,
          emailVerificationExpires: verificationExpires,

          acceptedMarketingEmails: req.body.acceptedMarketingEmails || false,
          preferredCurrency: systemCurrency,
          wallet: {
            create: {
              balance: 0,
            },
          },
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isSeller: true,
          isAdmin: true,
          referralCode: true,
        },
      })

      console.log('User created successfully:', user.id)
      // Send verification email
      const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email?token=${verificationToken}`
      const verifyHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Verify Your Email</h2>
          <p>Welcome to YONKO! Please verify your email address to activate your account.</p>
          <p>
            <a href="${verifyUrl}" style="background-color: #00D1FF; color: #000; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Verify Email</a>
          </p>
          <p style="font-size: 12px; color: #666; margin-top: 20px;">Link expires in 1 hour.</p>
        </div>
      `

      // Fire and forget email sending so it doesn't block response
      sendEmail(
        email,
        'Verify your email address - YONKO',
        verifyHtml,
        `Please verify your email here: ${verifyUrl}`
      ).catch(err => console.error('Failed to send verification email:', err));

      console.log('Registration successful for:', email)
      res.status(201).json({ message: 'Registration successful. Please check your email to verify your account.' })
    } catch (error: any) {
      console.error('Register error:', error)
      console.error('Error code:', error.code)
      console.error('Error message:', error.message)
      console.error('Error stack:', error.stack)

      // Return more specific error messages
      if (error.code === 'P2002') {
        return res.status(400).json({ error: 'Email already registered' })
      }
      if (error.message?.includes('connect') || error.message?.includes('Can\'t reach database')) {
        return res.status(500).json({ error: 'Database connection failed. Check your DATABASE_URL in .env' })
      }
      if (error.message?.includes('JWT_SECRET')) {
        return res.status(500).json({ error: 'Server configuration error: JWT_SECRET is required' })
      }

      const errorResponse: any = {
        error: error.message || 'Registration failed'
      }

      if (process.env.NODE_ENV === 'development') {
        errorResponse.details = error.stack
        errorResponse.code = error.code
      }

      res.status(500).json(errorResponse)
    }
  }
)

// Login
router.post(
  '/login',
  authRateLimiter,
  sanitizeInput,
  [
    body('email').isEmail().normalizeEmail().isLength({ max: 255 }),
    body('password').notEmpty().isLength({ max: 500 }),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email, password } = req.body

      const user = await prisma.user.findUnique({
        where: { email },
      })

      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' })
      }

      // Check if email is verified
      if (!user.isEmailVerified) {
        return res.status(403).json({ error: 'Please verify your email address before logging in. Check your inbox.' })
      }

      // Check if user is banned
      if (user.isBanned) {
        return res.status(403).json({
          error: 'Account banned',
          banReason: user.banReason || 'Your account has been banned. Please contact support for more information.'
        })
      }

      const isValid = await bcrypt.compare(password, user.password)

      if (!isValid) {
        return res.status(401).json({ error: 'Invalid credentials' })
      }

      const token = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          isSeller: user.isSeller,
          isAdmin: user.isAdmin,
        },
        process.env.JWT_SECRET!,
        { expiresIn: '7d' }
      )

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isSeller: user.isSeller,
          isAdmin: user.isAdmin,
          referralCode: user.referralCode,
          phoneNumber: user.phoneNumber,
        },
        token,
      })
    } catch (error) {
      console.error('Login error:', error)
      res.status(500).json({ error: 'Login failed' })
    }
  }
)

// Verify Email
router.post(
  '/verify-email',
  authRateLimiter,
  sanitizeInput,
  [
    body('token').notEmpty(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { token } = req.body
      const tokenHash = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex')

      const user = await prisma.user.findFirst({
        where: {
          emailVerificationToken: tokenHash,
          emailVerificationExpires: { gt: new Date() },
        },
      })

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired verification link' })
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          isEmailVerified: true,
          emailVerificationToken: null,
          emailVerificationExpires: null,
        },
      })

      res.json({ message: 'Email verified successfully. You can now log in.' })
    } catch (error) {
      console.error('Verify email error:', error)
      res.status(500).json({ error: 'Verification failed' })
    }
  }
)

// Get current user
router.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isSeller: true,
        isAdmin: true,
        referralCode: true,
        phoneNumber: true,
        bankName: true,
        accountHolderName: true,
        accountNumber: true,
        wallet: {
          select: {
            balance: true,
          },
        },
        sellerApplication: {
          select: {
            id: true,
            status: true,
            reason: true,
            submittedAt: true,
            reviewedAt: true,
          },
        },
      },
    })

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    res.json(user)
  } catch (error) {
    console.error('Get user error:', error)
    res.status(500).json({ error: 'Failed to get user' })
  }
})

// Toggle seller mode (deprecated - now requires application approval)
// This endpoint is kept for backwards compatibility but now only works for approved sellers
router.post('/toggle-seller', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId!

    // Check if user is already a seller (can toggle off)
    if (req.isSeller) {
      // Sellers can toggle off seller mode (but they stay approved)
      const user = await prisma.user.update({
        where: { id: userId },
        data: { isSeller: false },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isSeller: true,
          isAdmin: true,
          referralCode: true,
          phoneNumber: true,
          sellerApplication: {
            select: {
              id: true,
              status: true,
              reason: true,
              submittedAt: true,
              reviewedAt: true,
            },
          },
        },
      })

      const token = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          isSeller: user.isSeller,
          isAdmin: user.isAdmin,
        },
        process.env.JWT_SECRET!,
        { expiresIn: '7d' }
      )

      return res.json({ user, token })
    }

    // Check if user has an approved seller application
    const application = await prisma.sellerApplication.findUnique({
      where: { userId },
    })

    if (application?.status === 'approved') {
      // Re-enable seller mode for approved users
      const user = await prisma.user.update({
        where: { id: userId },
        data: { isSeller: true },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isSeller: true,
          isAdmin: true,
          referralCode: true,
          phoneNumber: true,
          sellerApplication: {
            select: {
              id: true,
              status: true,
              reason: true,
              submittedAt: true,
              reviewedAt: true,
            },
          },
        },
      })

      const token = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          isSeller: user.isSeller,
          isAdmin: user.isAdmin,
        },
        process.env.JWT_SECRET!,
        { expiresIn: '7d' }
      )

      return res.json({ user, token })
    }

    // Not a seller and not approved - need to apply first
    return res.status(403).json({
      error: 'Seller access requires approval. Please submit a seller application.',
      requiresApplication: true
    })
  } catch (error) {
    console.error('Toggle seller error:', error)
    res.status(500).json({ error: 'Failed to toggle seller mode' })
  }
})

// Update profile
router.put(
  '/profile',
  authenticate,
  sanitizeInput,
  [
    body('email').optional().isEmail().normalizeEmail().isLength({ max: 255 }),
    body('firstName').optional().trim().isLength({ max: 100 }).escape(),
    body('lastName').optional().trim().isLength({ max: 100 }).escape(),
    body('phoneNumber').optional().trim().custom((value) => {
      if (!value) return true
      if (normalizePhoneNumber(value)) return true
      throw new Error('Invalid international phone number format')
    }),
    body('bankName').optional().trim().isLength({ max: 100 }).escape(),
    body('accountHolderName').optional().trim().isLength({ max: 100 }).escape(),
    body('accountNumber').optional().trim().isLength({ max: 50 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email, firstName, lastName, phoneNumber } = req.body
      const updateData: any = {}

      if (email) {
        const existing = await prisma.user.findUnique({ where: { email } })
        if (existing && existing.id !== req.userId) {
          return res.status(400).json({ error: 'Email already in use' })
        }
        updateData.email = email
      }
      if (firstName) updateData.firstName = firstName
      if (lastName) updateData.lastName = lastName
      if (phoneNumber !== undefined) {
        updateData.phoneNumber = normalizePhoneNumber(phoneNumber)
      }
      if (req.body.bankName !== undefined) updateData.bankName = req.body.bankName
      if (req.body.accountHolderName !== undefined) updateData.accountHolderName = req.body.accountHolderName
      if (req.body.accountNumber !== undefined) updateData.accountNumber = req.body.accountNumber
      // Preferred currency is managed by admin only now
      // if (preferredCurrency) { ... }

      const user = await prisma.user.update({
        where: { id: req.userId! },
        data: updateData,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          isSeller: true,
          isAdmin: true,
          phoneNumber: true,
          bankName: true,
          accountHolderName: true,
          accountNumber: true,
        },
      })

      res.json(user)
    } catch (error) {
      console.error('Update profile error:', error)
      res.status(500).json({ error: 'Failed to update profile' })
    }
  }
)

// Change password
router.put(
  '/password',
  authenticate,
  sanitizeInput,
  [
    body('currentPassword').notEmpty().isLength({ max: 500 }),
    body('newPassword')
      .isLength({ min: 8 })
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'i')
      .withMessage('Password must be at least 8 characters and contain uppercase, lowercase, and number'),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { currentPassword, newPassword } = req.body

      const user = await prisma.user.findUnique({
        where: { id: req.userId! },
      })

      if (!user) {
        return res.status(404).json({ error: 'User not found' })
      }

      const isValid = await bcrypt.compare(currentPassword, user.password)
      if (!isValid) {
        return res.status(401).json({ error: 'Current password is incorrect' })
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10)

      await prisma.user.update({
        where: { id: req.userId! },
        data: { password: hashedPassword },
      })

      res.json({ message: 'Password updated successfully' })
    } catch (error) {
      console.error('Change password error:', error)
      res.status(500).json({ error: 'Failed to change password' })
    }
  }
)

// Forgot password
router.post(
  '/forgot-password',
  authRateLimiter,
  sanitizeInput,
  [
    body('email').isEmail().normalizeEmail(),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { email } = req.body
      const user = await prisma.user.findUnique({ where: { email } })

      if (!user) {
        // Return success even if user not found to prevent enumeration
        return res.json({ message: 'If this email exists, a reset link has been sent' })
      }

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString('hex')
      const resetTokenHash = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex')

      const resetExpires = new Date(Date.now() + 3600000) // 1 hour

      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordToken: resetTokenHash,
          resetPasswordExpires: resetExpires,
        },
      })

      // Send email
      const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Reset Your Password</h2>
          <p>You requested a password reset. Click the link below to set a new password:</p>
          <p>
            <a href="${resetUrl}" style="background-color: #00D1FF; color: #000; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Password</a>
          </p>
          <p>If you didn't request this, you can safely ignore this email.</p>
          <p style="font-size: 12px; color: #666; margin-top: 20px;">Link expires in 1 hour.</p>
        </div>
      `

      try {
        await sendEmail(
          email,
          'Reset your password',
          emailHtml,
          `Use this link to reset your password: ${resetUrl}`
        )
        console.log('Reset email sent to:', email)
      } catch (err: any) {
        console.error('Failed to send reset email:', err)
        // We still return success to frontend to avoid leaking email existence
      }

      res.json({ message: 'If this email exists, a reset link has been sent' })
    } catch (error) {
      console.error('Forgot password error:', error)
      res.status(500).json({ error: 'Request failed' })
    }
  }
)

// Reset password
router.post(
  '/reset-password',
  authRateLimiter,
  sanitizeInput,
  [
    body('token').notEmpty(),
    body('newPassword')
      .isLength({ min: 8 })
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'i')
      .withMessage('Password must be at least 8 characters and contain uppercase, lowercase, and number'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { token, newPassword } = req.body
      const resetTokenHash = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex')

      const user = await prisma.user.findFirst({
        where: {
          resetPasswordToken: resetTokenHash,
          resetPasswordExpires: { gt: new Date() },
        },
      })

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired token' })
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10)

      await prisma.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          resetPasswordToken: null,
          resetPasswordExpires: null,
        },
      })

      res.json({ message: 'Password reset successfully' })
    } catch (error) {
      console.error('Reset password error:', error)
      res.status(500).json({ error: 'Reset failed' })
    }
  }
)

export default router
