ALTER TABLE "products"
ADD COLUMN IF NOT EXISTS "average_rating" DECIMAL(3,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "total_reviews" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "orders"
ADD COLUMN IF NOT EXISTS "eligible_for_review" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "review_reminder_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "last_review_reminder_at" TIMESTAMP(3);

UPDATE "orders"
SET "eligible_for_review" = true
WHERE "status" = 'completed' AND "eligible_for_review" = false;

CREATE TABLE IF NOT EXISTS "product_reviews" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "buyer_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "review_text" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_reviews_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "product_reviews_product_id_idx" ON "product_reviews"("product_id");
CREATE INDEX IF NOT EXISTS "product_reviews_order_id_idx" ON "product_reviews"("order_id");
CREATE INDEX IF NOT EXISTS "product_reviews_buyer_id_idx" ON "product_reviews"("buyer_id");
CREATE INDEX IF NOT EXISTS "product_reviews_created_at_idx" ON "product_reviews"("created_at");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'product_reviews_product_id_fkey'
    ) THEN
        ALTER TABLE "product_reviews"
        ADD CONSTRAINT "product_reviews_product_id_fkey"
        FOREIGN KEY ("product_id") REFERENCES "products"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'product_reviews_order_id_fkey'
    ) THEN
        ALTER TABLE "product_reviews"
        ADD CONSTRAINT "product_reviews_order_id_fkey"
        FOREIGN KEY ("order_id") REFERENCES "orders"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'product_reviews_buyer_id_fkey'
    ) THEN
        ALTER TABLE "product_reviews"
        ADD CONSTRAINT "product_reviews_buyer_id_fkey"
        FOREIGN KEY ("buyer_id") REFERENCES "users"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'product_reviews_rating_check'
    ) THEN
        ALTER TABLE "product_reviews"
        ADD CONSTRAINT "product_reviews_rating_check"
        CHECK ("rating" >= 1 AND "rating" <= 5);
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "product_reviews_order_id_product_id_buyer_id_key"
ON "product_reviews"("order_id", "product_id", "buyer_id");
