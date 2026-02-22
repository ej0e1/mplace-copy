import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'

const router = express.Router()

// Get all categories
router.get('/', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=600')
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
    })
    // Sort to show Google, Instagram, Reddit, YouTube, Other first
    const priorityOrder = ['Google', 'Instagram', 'Reddit', 'YouTube', 'Other']
    const sorted = categories.sort((a, b) => {
      const aIndex = priorityOrder.indexOf(a.name)
      const bIndex = priorityOrder.indexOf(b.name)
      if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex
      if (aIndex !== -1) return -1
      if (bIndex !== -1) return 1
      return a.name.localeCompare(b.name)
    })
    res.json(sorted)
  } catch (error) {
    console.error('Get categories error:', error)
    res.status(500).json({ error: 'Failed to fetch categories' })
  }
})

// Create category (admin only)
router.post(
  '/',
  authenticate,
  requireAdmin,
  sanitizeInput,
  [
    body('name').trim().notEmpty().isLength({ max: 100 }).escape(),
    body('slug').trim().notEmpty().isLength({ max: 100 }).matches(/^[a-z0-9-]+$/),
    body('description').optional().trim().isLength({ max: 1000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { name, slug, description } = req.body

      const category = await prisma.category.create({
        data: {
          name,
          slug,
          description,
        },
      })

      res.status(201).json(category)
    } catch (error: any) {
      if (error.code === 'P2002') {
        return res.status(400).json({ error: 'Category already exists' })
      }
      console.error('Create category error:', error)
      res.status(500).json({ error: 'Failed to create category' })
    }
  }
)

// Update category (admin only)
router.put(
  '/:id',
  authenticate,
  requireAdmin,
  sanitizeInput,
  [
    body('name').optional().trim().notEmpty().isLength({ max: 100 }).escape(),
    body('description').optional().trim().isLength({ max: 1000 }).escape(),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params
      const { name, description } = req.body

      const category = await prisma.category.update({
        where: { id },
        data: {
          ...(name && { name }),
          ...(description !== undefined && { description }),
        },
      })

      res.json(category)
    } catch (error) {
      console.error('Update category error:', error)
      res.status(500).json({ error: 'Failed to update category' })
    }
  }
)

// Delete category (admin only)
router.delete('/:id', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params

    await prisma.category.delete({
      where: { id },
    })

    res.json({ message: 'Category deleted' })
  } catch (error) {
    console.error('Delete category error:', error)
    res.status(500).json({ error: 'Failed to delete category' })
  }
})

export default router
