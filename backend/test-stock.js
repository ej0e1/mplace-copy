const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
    const seller = await prisma.user.findFirst({ where: { isSeller: true } });
    console.log("Seller:", seller.email);
    const cat = await prisma.category.findFirst();
    let product = await prisma.product.create({
        data: {
            title: 'Test Delivery Stock',
            slug: 'test-delivery-stock-' + Date.now(),
            price: 10,
            categoryId: cat.id,
            sellerId: seller.id,
            deliveryType: 'MANUAL',
            manualStock: 0,
            stock: 0
        }
    });
    console.log("Created:", product.stock, product.manualStock);
    const updated = await prisma.product.update({
        where: { id: product.id },
        data: { stock: 5, manualStock: 5 }
    });
    console.log("Updated via prisma.update:", updated.stock, updated.manualStock);
    const fetched = await prisma.product.findUnique({ where: { id: product.id } });
    console.log("Fetched again:", fetched.stock, fetched.manualStock);
}
run().catch(console.error).finally(() => prisma.$disconnect());
