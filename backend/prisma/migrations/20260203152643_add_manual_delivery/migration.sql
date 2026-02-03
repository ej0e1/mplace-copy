-- CreateEnum
CREATE TYPE "DeliveryType" AS ENUM ('AUTO', 'MANUAL');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'pending_delivery';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "delivered_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "delivery_type" "DeliveryType" NOT NULL DEFAULT 'AUTO';
