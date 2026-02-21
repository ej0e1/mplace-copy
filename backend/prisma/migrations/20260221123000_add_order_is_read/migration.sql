ALTER TABLE "orders"
ADD COLUMN IF NOT EXISTS "is_read" BOOLEAN NOT NULL DEFAULT false;

UPDATE "orders"
SET "is_read" = NOT COALESCE("is_viewed_by_admin", false)
WHERE "is_read" = false;

CREATE INDEX IF NOT EXISTS "orders_is_read_idx" ON "orders"("is_read");

