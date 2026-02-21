-- Safe migration to fix the is_read column conflict
-- Handles cases where is_viewed_by_admin might or might not exist

DO $$ 
BEGIN 
    -- 1. Rename if old column exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='is_viewed_by_admin') THEN
        ALTER TABLE "orders" RENAME COLUMN "is_viewed_by_admin" TO "is_read";
    END IF;

    -- 2. Add if new column still missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='is_read') THEN
        ALTER TABLE "orders" ADD COLUMN "is_read" BOOLEAN NOT NULL DEFAULT false;
    END IF;
END $$;
