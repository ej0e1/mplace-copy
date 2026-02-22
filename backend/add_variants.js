const fs = require('fs');
let schema = fs.readFileSync('prisma/schema.prisma', 'utf8');

// Update CartItem
schema = schema.replace(
    /model CartItem \{[\s\S]*?@@map\("cart_items"\)[\s\S]*?\}/,
    (match) => {
        let replaced = match.replace('quantity  Int', 'variantId String?  @map("variant_id")\n  quantity  Int');
        replaced = replaced.replace('product Product @relation(fields: [productId], references: [id])', 'product Product @relation(fields: [productId], references: [id])\n  variant ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)');
        replaced = replaced.replace('@@unique([cartId, productId])', '@@index([variantId])');
        return replaced;
    }
);

// Update OrderItem
schema = schema.replace(
    /model OrderItem \{[\s\S]*?@@map\("order_items"\)[\s\S]*?\}/,
    (match) => {
        let replaced = match.replace('quantity  Int', 'variantId String?  @map("variant_id")\n  quantity  Int');
        replaced = replaced.replace('product Product @relation(fields: [productId], references: [id])', 'product Product @relation(fields: [productId], references: [id])\n  variant ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)');
        replaced = replaced.replace('@@index([productId])', '@@index([productId])\n  @@index([variantId])');
        return replaced;
    }
);

// Update Product
schema = schema.replace(
    'keys        ProductKey[]',
    'keys        ProductKey[]\n  variants    ProductVariant[]'
);

// Add ProductVariant model
schema += `
model ProductVariant {
  id          String    @id @default(cuid())
  productId   String    @map("product_id")
  variantName String    @map("variant_name")
  price       Decimal   @db.Decimal(16, 8)
  stock       Int       @default(0)
  isActive    Boolean   @default(true) @map("is_active")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  product     Product   @relation(fields: [productId], references: [id], onDelete: Cascade)
  cartItems   CartItem[]
  orderItems  OrderItem[]

  @@map("product_variants")
  @@index([productId])
  @@index([isActive])
}
`;

fs.writeFileSync('prisma/schema.prisma', schema);
console.log('Schema updated successfully');
