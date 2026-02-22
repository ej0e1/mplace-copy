import { PrismaClient, Prisma } from '@prisma/client'

/**
 * Assigns digital keys to an order item atomically using row locking.
 * This ensures no key is delivered twice and handles concurrency safely.
 * 
 * @param tx - Prisma transaction client
 * @param productId - Product ID to get keys from
 * @param quantity - Number of keys needed
 * @param orderItemId - Order item ID to attach keys to
 * @returns Array of assigned keys
 * @throws Error if insufficient keys available
 */
export async function assignKeysToOrderItem(
  tx: any,
  productId: string,
  quantity: number,
  orderItemId: string,
  variantId?: string | null
): Promise<string[]> {
  // Use row-level locking to prevent race conditions
  // MySQL/Prisma doesn't support SELECT FOR UPDATE directly in findMany,
  // so we'll use a different approach with transactions and unique constraints

  const assignedKeys: string[] = []

  // Use raw SQL with FOR UPDATE to ensure atomic key assignment
  // This prevents race conditions in concurrent checkout scenarios
  // Validate inputs to prevent injection
  if (!productId || typeof productId !== 'string' || productId.length > 100) {
    throw new Error('Invalid product ID')
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
    throw new Error('Invalid quantity')
  }
  if (!orderItemId || typeof orderItemId !== 'string' || orderItemId.length > 100) {
    throw new Error('Invalid order item ID')
  }

  for (let i = 0; i < quantity; i++) {
    // Find and lock an available key using parameterized raw SQL (safe from injection)
    const result = variantId ? await tx.$queryRaw`
      SELECT id, key_value 
      FROM product_keys 
      WHERE product_id = ${productId} 
        AND variant_id = ${variantId}
        AND status = 'available' 
      ORDER BY created_at ASC 
      LIMIT 1 
      FOR UPDATE
    ` as Array<{ id: string; key_value: string }> : await tx.$queryRaw`
      SELECT id, key_value 
      FROM product_keys 
      WHERE product_id = ${productId} 
        AND variant_id IS NULL
        AND status = 'available' 
      ORDER BY created_at ASC 
      LIMIT 1 
      FOR UPDATE
    ` as Array<{ id: string; key_value: string }>

    if (!result || result.length === 0) {
      // Rollback: not enough keys available
      throw new Error(`Insufficient keys available for product ${productId}. Required: ${quantity}, Available: ${assignedKeys.length}`)
    }

    const availableKey = result[0]

    // Atomically update the key to sold status
    // The FOR UPDATE lock ensures no other transaction can claim this key
    const updatedKey = await tx.productKey.update({
      where: {
        id: availableKey.id,
      },
      data: {
        status: 'sold',
        soldAt: new Date(),
        orderItemId,
      },
    })

    assignedKeys.push(updatedKey.keyValue)
  }

  return assignedKeys
}

/**
 * Validates that enough keys are available for a product.
 * This is a pre-check before starting the order process.
 * 
 * @param tx - Prisma transaction client
 * @param productId - Product ID to check
 * @param quantity - Number of keys needed
 * @returns true if enough keys are available
 */
export async function validateKeyAvailability(
  tx: any,
  productId: string,
  quantity: number,
  variantId?: string | null
): Promise<boolean> {
  const availableCount = await tx.productKey.count({
    where: {
      productId,
      variantId: variantId || null,
      status: 'available',
    },
  })

  return availableCount >= quantity
}
