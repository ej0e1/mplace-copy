-- Add SEO-friendly slug to products
ALTER TABLE "products" ADD COLUMN "slug" TEXT;

-- Generate base slug from title
UPDATE "products"
SET "slug" = lower(
  trim(both '-' from regexp_replace(coalesce("title", ''), '[^a-zA-Z0-9]+', '-', 'g'))
);

-- Ensure non-empty base slug
UPDATE "products"
SET "slug" = 'product'
WHERE "slug" IS NULL OR "slug" = '';

-- De-duplicate existing slugs by suffixing row number
WITH ranked AS (
  SELECT
    "id",
    "slug",
    ROW_NUMBER() OVER (PARTITION BY "slug" ORDER BY "created_at", "id") AS rn
  FROM "products"
)
UPDATE "products" p
SET "slug" = CASE
  WHEN ranked.rn = 1 THEN ranked."slug"
  ELSE ranked."slug" || '-' || ranked.rn
END
FROM ranked
WHERE ranked."id" = p."id";

ALTER TABLE "products" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "products_slug_key" ON "products"("slug");
CREATE INDEX "products_slug_idx" ON "products"("slug");
