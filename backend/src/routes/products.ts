import express from 'express'
import { prisma } from '../utils/prisma'
import { authenticate, requireSeller, AuthRequest } from '../middleware/auth'
import { body, validationResult } from 'express-validator'
import { sanitizeInput } from '../middleware/security'
import { deleteValidationService } from '../services/deleteValidation'
import { normalizeToBase } from '../utils/exchangeRates'
import { generateUniqueProductSlug } from '../utils/slug'

const router = express.Router()

const getProductByIdOrSlug = async (identifier: string) => {
  return prisma.product.findFirst({
    where: {
      OR: [{ id: identifier }, { slug: identifier }],
      isDeleted: false,
    },
    include: {
      category: true,
      seller: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          isAdmin: true,
        },
      },
      variants: {
        where: { isActive: true }
      }
    },
  })
}

// Get all products (with filters)
router.get('/', async (req, res) => {
  try {
    // Product list is public and can be safely short-term cached.
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')

    const { category, search, sort = 'popular', limit } = req.query

    // Sanitize and validate inputs
    const parsedLimit = limit ? Math.min(Math.max(parseInt(String(limit), 10) || 0, 1), 100) : undefined

    const sanitizedCategory = typeof category === 'string' ? category.trim().substring(0, 100) : undefined
    const sanitizedSearch = typeof search === 'string' ? search.trim().substring(0, 200) : undefined
    const sanitizedSort = typeof sort === 'string' && ['popular', 'price_low', 'price_high'].includes(sort) ? sort : 'popular'

    const where: any = {
      isActive: true,
      isDeleted: false,
    }

    if (sanitizedCategory && sanitizedCategory !== 'all') {
      where.category = { slug: sanitizedCategory }
    }

    if (sanitizedSearch) {
      where.OR = [
        { title: { contains: sanitizedSearch, mode: 'insensitive' } },
        { description: { contains: sanitizedSearch, mode: 'insensitive' } },
      ]
    }

    const orderBy: any = {}
    if (sanitizedSort === 'popular') {
      orderBy.createdAt = 'desc'
    } else if (sanitizedSort === 'price_low') {
      orderBy.price = 'asc'
    } else if (sanitizedSort === 'price_high') {
      orderBy.price = 'desc'
    }

    const products = await prisma.product.findMany({
      where,
      include: {
        category: true,
        seller: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            isAdmin: true,
          },
        },
        variants: {
          where: { isActive: true }
        }
      },
      orderBy,
      ...(parsedLimit ? { take: parsedLimit } : {}),
    })

    res.json(products)
  } catch (error) {
    console.error('Get products error:', error)
    res.status(500).json({ error: 'Failed to fetch products' })
  }
})

// Get product reviews (paginated)
router.get('/:id/reviews', async (req, res) => {
  try {
    // Reviews are public and can be short-term cached.
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120')

    const productIdentifier = req.params.id
    if (!productIdentifier || typeof productIdentifier !== 'string' || productIdentifier.length > 200) {
      return res.status(400).json({ error: 'Invalid product ID' })
    }

    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: productIdentifier }, { slug: productIdentifier }],
        isDeleted: false,
      },
      select: { id: true },
    })

    if (!product) {
      return res.status(404).json({ error: 'Product not found' })
    }

    const rawPage = Number(req.query.page || 1)
    const rawLimit = Number(req.query.limit || 3)
    const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 20) : 3
    const skip = (page - 1) * limit

    const [total, reviews] = await Promise.all([
      prisma.productReview.count({
        where: { productId: product.id },
      }),
      prisma.productReview.findMany({
        where: { productId: product.id },
        include: {
          buyer: {
            select: {
              firstName: true,
              lastName: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ])

    const totalPages = Math.max(1, Math.ceil(total / limit))

    return res.json({
      reviews: reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        reviewText: review.reviewText,
        createdAt: review.createdAt,
        buyerName: `${review.buyer.firstName} ${review.buyer.lastName}`.trim(),
        verifiedPurchase: true,
      })),
      total,
      totalPages,
      currentPage: page,
    })
  } catch (error) {
    console.error('Get product reviews error:', error)
    res.status(500).json({ error: 'Failed to fetch product reviews' })
  }
})

// Get single product
router.get('/:id', async (req, res) => {
  try {
    // Validate ID format
    const productIdentifier = req.params.id
    if (!productIdentifier || typeof productIdentifier !== 'string' || productIdentifier.length > 200) {
      return res.status(400).json({ error: 'Invalid product ID' })
    }

    // Cache the product data for 60 seconds
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')

    const product = await getProductByIdOrSlug(productIdentifier)

    if (!product) {
      return res.status(404).json({ error: 'Product not found' })
    }

    res.json(product)
  } catch (error) {
    console.error('Get product error:', error)
    res.status(500).json({ error: 'Failed to fetch product' })
  }
})

// Create product (seller only)
router.post(
  '/',
  authenticate,
  requireSeller,
  sanitizeInput,
  [
    body('title').trim().notEmpty().isLength({ max: 500 }).escape(),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }).escape(),
    body('price').isFloat({ min: 0, max: 999999.99 }),
    body('categoryId').notEmpty().isString().isLength({ min: 1, max: 50 }),
    body('imageUrl').optional({ values: 'falsy' }).isURL().isLength({ max: 1000 }),
    body('region').optional({ values: 'falsy' }).isString().isLength({ max: 100 }).escape(),
    body('deliveryText').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).escape(),
    body('regionText').optional({ values: 'falsy' }).trim().isLength({ max: 200 }).escape(),
    body('regionText').optional({ values: 'falsy' }).trim().isLength({ max: 200 }).escape(),
    body('deliveryType').optional().isIn(['AUTO', 'MANUAL']),
    body('manualStock').optional().isInt({ min: 0, max: 999999 }),
    body('warrantyHours').optional().isInt({ min: 0, max: 87600 }), // Max 10 years
    body('requireEmail').optional().isBoolean(),
    body('requireWhatsapp').optional().isBoolean(),
    body('requireContactAfterPayment').optional().isBoolean(),
    body('contactInstruction').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        const errorMessages = errors.array().map((e: any) => e.msg).join(', ')
        return res.status(400).json({ error: `Validation failed: ${errorMessages}`, errors: errors.array() })
      }

      const {
        title,
        description,
        price,
        imageUrl,
        categoryId,
        region,
        deliveryText,
        regionText,
        deliveryType,
        manualStock,
        requireEmail,
        requireWhatsapp,
        requireContactAfterPayment,
        contactInstruction,
        variants,
      } = req.body

      // Fetch platform default currency for normalization
      const config = await prisma.platformConfig.findFirst()
      const platformCurrency = config?.defaultCurrency || 'MYR'
      const normalizedPrice = await normalizeToBase(parseFloat(price), platformCurrency)

      const normalizedVariants = Array.isArray(variants) ? await Promise.all(variants.map(async (v: any) => ({
        variantName: v.variantName,
        price: await normalizeToBase(parseFloat(v.price), platformCurrency),
        stock: parseInt(v.stock || 0),
        warrantyHours: v.warrantyHours !== undefined && v.warrantyHours !== null ? parseInt(v.warrantyHours) : null,
      }))) : []
      const manualVariantStockTotal = normalizedVariants.reduce((sum, v) => sum + (v.stock || 0), 0)
      const hasManualVariants = (deliveryType || 'AUTO') === 'MANUAL' && normalizedVariants.length > 0

      // Verify category exists
      const category = await prisma.category.findUnique({ where: { id: categoryId } })
      if (!category) {
        return res.status(400).json({ error: 'Invalid category selected' })
      }

      // Stock is automatically calculated from available keys (defaults to 0)
      const slug = await generateUniqueProductSlug(prisma, title)
      const product = await prisma.product.create({
        data: {
          title,
          slug,
          description: description || null,
          price: normalizedPrice,
          stock: deliveryType === 'MANUAL'
            ? (hasManualVariants ? manualVariantStockTotal : parseInt(manualStock || 0))
            : 0, // MANUAL: use variants total when variants exist, else manualStock
          imageUrl: imageUrl || null,
          region: region || 'Global',
          deliveryText: deliveryText || null,
          regionText: regionText || null,

          deliveryType: deliveryType || 'AUTO',
          manualStock: deliveryType === 'MANUAL'
            ? (hasManualVariants ? manualVariantStockTotal : parseInt(manualStock || 0))
            : 0,
          requireEmail: !!requireEmail,
          requireWhatsapp: !!requireWhatsapp,
          requireContactAfterPayment: !!requireContactAfterPayment,
          contactInstruction: contactInstruction || null,
          warrantyHours: req.body.warrantyHours ? parseInt(req.body.warrantyHours) : 24,
          categoryId,
          sellerId: req.userId!,
          ...(normalizedVariants.length > 0 && { variants: { create: normalizedVariants } })
        },
        include: {
          category: true,
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          variants: true,
        },
      })

      res.status(201).json(product)
    } catch (error) {
      console.error('Create product error:', error)
      res.status(500).json({ error: 'Failed to create product' })
    }
  }
)

// Update product (seller only - own products)
router.put(
  '/:id',
  authenticate,
  requireSeller,
  sanitizeInput,
  [
    body('title').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).escape(),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }).escape(),
    body('price').optional({ values: 'falsy' }).isFloat({ min: 0, max: 999999.99 }),
    body('categoryId').optional({ values: 'falsy' }).isString().isLength({ min: 1, max: 50 }),
    body('imageUrl').optional({ values: 'falsy' }).isURL().isLength({ max: 1000 }),
    body('region').optional({ values: 'falsy' }).isString().isLength({ max: 100 }).escape(),
    body('deliveryText').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).escape(),
    body('regionText').optional({ values: 'falsy' }).trim().isLength({ max: 200 }).escape(),
    body('deliveryType').optional().isIn(['AUTO', 'MANUAL']),
    body('warrantyHours').optional().isInt({ min: 0, max: 87600 }),
    body('isActive').optional().isBoolean(),
    body('manualStock').optional().isInt({ min: 0, max: 999999 }),
    body('requireEmail').optional().isBoolean(),
    body('requireWhatsapp').optional().isBoolean(),
    body('requireContactAfterPayment').optional().isBoolean(),
    body('contactInstruction').optional({ values: 'falsy' }).trim().isLength({ max: 500 }),
  ],
  async (req: AuthRequest, res) => {
    try {
      const errors = validationResult(req)
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() })
      }

      const { id } = req.params

      const existingProduct = await prisma.product.findUnique({
        where: { id },
      })

      if (!existingProduct) {
        return res.status(404).json({ error: 'Product not found' })
      }

      if (existingProduct.sellerId !== req.userId && !req.isAdmin) {
        return res.status(403).json({ error: 'Not authorized' })
      }

      const { title, description, price, imageUrl, categoryId, isActive, region, deliveryText, regionText, deliveryType, manualStock, requireEmail, requireWhatsapp, requireContactAfterPayment, contactInstruction, variants } =
        req.body

      // Determine the final delivery type (from body or existing)
      const targetDeliveryType = deliveryType || existingProduct.deliveryType
      const incomingVariantStockTotal = Array.isArray(variants)
        ? variants.reduce((sum: number, v: any) => sum + (parseInt(v?.stock || 0) || 0), 0)
        : 0

      // Calculate final stock based on delivery type
      let finalStock = existingProduct.stock
      if (targetDeliveryType === 'MANUAL') {
        // For MANUAL + variants, aggregate variant stocks. Otherwise use manualStock fallback.
        finalStock = Array.isArray(variants) && variants.length > 0
          ? incomingVariantStockTotal
          : (manualStock !== undefined ? parseInt(manualStock) : existingProduct.manualStock)
      } else {
        // Sync with available keys for AUTO
        finalStock = await prisma.productKey.count({
          where: {
            productId: id,
            status: 'available',
          },
        })
      }

      let normalizedUpdatePrice = undefined
      let updatedSlug = undefined
      const config = await prisma.platformConfig.findFirst()
      const platformCurrency = config?.defaultCurrency || 'MYR'

      if (price !== undefined) {
        normalizedUpdatePrice = await normalizeToBase(parseFloat(price), platformCurrency)
      }
      if (title !== undefined) {
        updatedSlug = await generateUniqueProductSlug(prisma, title, existingProduct.id)
      }

      if (Array.isArray(variants)) {
        const incomingIds = variants.map((v: any) => v.id).filter(Boolean);
        await prisma.productVariant.updateMany({
          where: { productId: id, id: { notIn: incomingIds } },
          data: { isActive: false }
        });

        for (const v of variants) {
          const normalizedVariantPrice = await normalizeToBase(parseFloat(v.price), platformCurrency)
          const variantData = {
            variantName: v.variantName,
            price: normalizedVariantPrice,
            stock: parseInt(v.stock || 0),
            warrantyHours: v.warrantyHours !== undefined && v.warrantyHours !== null ? parseInt(v.warrantyHours) : null,
            isActive: v.isActive !== undefined ? !!v.isActive : true,
          };

          if (v.id) {
            await prisma.productVariant.update({
              where: { id: v.id },
              data: variantData
            });
          } else {
            await prisma.productVariant.create({
              data: { productId: id, ...variantData }
            });
          }
        }
      }

      const product = await prisma.product.update({
        where: { id },
        data: {
          ...(title !== undefined && { title }),
          ...(updatedSlug !== undefined && { slug: updatedSlug }),
          ...(description !== undefined && { description: description || null }),
          ...(price !== undefined && { price: normalizedUpdatePrice }),
          stock: finalStock,
          ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
          ...(region !== undefined && { region: region || 'Global' }),
          ...(deliveryText !== undefined && { deliveryText: deliveryText || null }),
          ...(regionText !== undefined && { regionText: regionText || null }),
          ...(deliveryType !== undefined && { deliveryType }),
          ...((targetDeliveryType === 'MANUAL')
            ? { manualStock: finalStock }
            : (manualStock !== undefined ? { manualStock: parseInt(manualStock) } : {})),
          ...(requireEmail !== undefined && { requireEmail: !!requireEmail }),
          ...(requireWhatsapp !== undefined && { requireWhatsapp: !!requireWhatsapp }),
          ...(requireContactAfterPayment !== undefined && { requireContactAfterPayment: !!requireContactAfterPayment }),
          ...(contactInstruction !== undefined && { contactInstruction: contactInstruction || null }),
          ...(req.body.warrantyHours !== undefined && { warrantyHours: parseInt(req.body.warrantyHours) }),
          ...(categoryId !== undefined && { categoryId }),
          ...(isActive !== undefined && { isActive }),
        },
        include: {
          category: true,
          seller: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          variants: {
            where: { isActive: true }
          },
        },
      })

      res.json(product)
    } catch (error) {
      console.error('Update product error:', error)
      res.status(500).json({ error: 'Failed to update product' })
    }
  }
)

// Delete product (seller only - own products) - SOFT or HARD DELETE
router.delete('/:id', authenticate, requireSeller, async (req: AuthRequest, res) => {
  try {
    const { id } = req.params
    const mode = req.query.mode === 'permanent' ? 'permanent' : 'archive'

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            orderItems: true
          }
        }
      }
    })

    if (!product) {
      return res.status(404).json({ error: 'Product not found' })
    }

    if (product.sellerId !== req.userId && !req.isAdmin) {
      return res.status(403).json({ error: 'Not authorized' })
    }

    // --- HARD DELETE LOGIC ---
    if (mode === 'permanent') {
      const salesCount = product._count.orderItems

      // sellers can only permanent delete if no sales history
      // admins can override this, but we must manually clean up children to avoid P2003
      if (salesCount > 0) {
        if (!req.isAdmin) {
          return res.status(400).json({
            error: 'Cannot permanently delete product with sales history. Please use Archive instead.',
            salesCount
          })
        }

        // Admin Override: Clean up associated order items first to avoid P2003
        console.log(`[Delete Product] [ADMIN OVERRIDE] Cleaning up ${salesCount} order items for product: ${id}`)
        await prisma.orderItem.deleteMany({
          where: { productId: id }
        })
      }

      // Perform hard delete
      await prisma.product.delete({
        where: { id }
      })

      console.log(`[Delete Product] [PERMANENT] User ${req.userId} deleted product: ${id}`)
      return res.json({ message: 'Product permanently deleted', deleted: true, id })
    }

    // --- SOFT DELETE LOGIC (Archive) ---
    // Check if already deleted
    if (product.isDeleted) {
      return res.status(400).json({ error: 'Product is already archived' })
    }

    // Validate if product can be safely archived
    const validation = await deleteValidationService.validateProductDeletion(prisma, id)

    if (!validation.canDelete) {
      return res.status(400).json({
        error: 'Cannot archive listing',
        errorCode: validation.errorCode,
        reasons: validation.reasons,
      })
    }

    // Perform soft delete (archive)
    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
      },
      include: {
        category: true,
        _count: {
          select: {
            orderItems: true,
          },
        },
      },
    })

    console.log(`[Delete Product] [ARCHIVE] Successfully archived product: ${id}`)

    res.json({
      message: 'Product archived successfully',
      product: updatedProduct
    })
  } catch (error) {
    console.error('Delete product error:', error)
    res.status(500).json({ error: 'Failed to delete product' })
  }
})

export default router
