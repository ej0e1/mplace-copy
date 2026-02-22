-- Add variants support to align DB with current Prisma schema

-- 1) Product variants table
CREATE TABLE IF NOT EXISTS "product_variants" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "variant_name" TEXT NOT NULL,
    "price" DECIMAL(16,8) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "warranty_hours" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "product_variants_product_id_idx" ON "product_variants"("product_id");
CREATE INDEX IF NOT EXISTS "product_variants_is_active_idx" ON "product_variants"("is_active");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_product_id_fkey'
  ) THEN
    ALTER TABLE "product_variants"
      ADD CONSTRAINT "product_variants_product_id_fkey"
      FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 2) Add optional variant linkage on cart/order/product_keys
ALTER TABLE "cart_items" ADD COLUMN IF NOT EXISTS "variant_id" TEXT;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "variant_id" TEXT;
ALTER TABLE "product_keys" ADD COLUMN IF NOT EXISTS "variant_id" TEXT;

-- 3) Cart item uniqueness and indexes
DROP INDEX IF EXISTS "cart_items_cart_id_product_id_key";
CREATE INDEX IF NOT EXISTS "cart_items_variant_id_idx" ON "cart_items"("variant_id");

-- Keep one base-item row per product when variant is NULL
CREATE UNIQUE INDEX IF NOT EXISTS "cart_items_cart_id_product_id_null_variant_key"
  ON "cart_items" ("cart_id", "product_id")
  WHERE "variant_id" IS NULL;

-- Keep one row per explicit variant
CREATE UNIQUE INDEX IF NOT EXISTS "cart_items_cart_id_product_id_variant_id_key"
  ON "cart_items" ("cart_id", "product_id", "variant_id")
  WHERE "variant_id" IS NOT NULL;

-- 4) Foreign keys for variant columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cart_items_variant_id_fkey'
  ) THEN
    ALTER TABLE "cart_items"
      ADD CONSTRAINT "cart_items_variant_id_fkey"
      FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'order_items_variant_id_fkey'
  ) THEN
    ALTER TABLE "order_items"
      ADD CONSTRAINT "order_items_variant_id_fkey"
      FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'product_keys_variant_id_fkey'
  ) THEN
    ALTER TABLE "product_keys"
      ADD CONSTRAINT "product_keys_variant_id_fkey"
      FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 5) Product key indexes/uniqueness by variant
CREATE INDEX IF NOT EXISTS "order_items_variant_id_idx" ON "order_items"("variant_id");
CREATE INDEX IF NOT EXISTS "product_keys_product_id_variant_id_status_idx" ON "product_keys"("product_id", "variant_id", "status");

DROP INDEX IF EXISTS "product_keys_product_id_key_value_key";

-- Preserve uniqueness for non-variant keys
CREATE UNIQUE INDEX IF NOT EXISTS "product_keys_product_id_key_value_null_variant_key"
  ON "product_keys" ("product_id", "key_value")
  WHERE "variant_id" IS NULL;

-- Enforce uniqueness for variant-specific keys
CREATE UNIQUE INDEX IF NOT EXISTS "product_keys_product_id_variant_id_key_value_key"
  ON "product_keys" ("product_id", "variant_id", "key_value")
  WHERE "variant_id" IS NOT NULL;
