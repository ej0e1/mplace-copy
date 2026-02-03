-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "is_viewed_by_admin" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "is_reviewed" BOOLEAN NOT NULL DEFAULT false;
