-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'cancelled_refunded';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN "cancel_reason" TEXT;
