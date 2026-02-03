import { prisma } from '../utils/prisma'

const categories = [
  { name: 'Google', slug: 'google', description: 'Google accounts and services' },
  { name: 'Instagram', slug: 'instagram', description: 'Instagram accounts' },
  { name: 'Reddit', slug: 'reddit', description: 'Reddit accounts' },
  { name: 'YouTube', slug: 'youtube', description: 'YouTube accounts' },
  { name: 'Other', slug: 'other', description: 'Other accounts and services' },
]

async function seedCategories() {
  console.log('Seeding categories...')
  
  for (const category of categories) {
    try {
      await prisma.category.upsert({
        where: { slug: category.slug },
        update: category,
        create: category,
      })
      console.log(`✓ Created/Updated category: ${category.name}`)
    } catch (error) {
      console.error(`✗ Failed to create category ${category.name}:`, error)
    }
  }
  
  console.log('Categories seeded successfully!')
}

seedCategories()
  .catch((error) => {
    console.error('Error seeding categories:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
