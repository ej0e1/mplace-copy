import { PrismaClient } from '@prisma/client'

export function slugifyProductTitle(title: string): string {
  const normalized = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return normalized || 'product'
}

export async function generateUniqueProductSlug(
  prisma: PrismaClient,
  title: string,
  excludeProductId?: string
): Promise<string> {
  const baseSlug = slugifyProductTitle(title)
  let candidate = baseSlug
  let counter = 2

  while (true) {
    const existing = await prisma.product.findFirst({
      where: {
        slug: candidate,
        ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
      },
      select: { id: true },
    })

    if (!existing) {
      return candidate
    }

    candidate = `${baseSlug}-${counter}`
    counter += 1
  }
}
