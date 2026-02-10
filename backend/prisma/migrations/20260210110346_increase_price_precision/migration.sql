-- AlterTable
ALTER TABLE "order_items" ALTER COLUMN "price" SET DATA TYPE DECIMAL(16,8);

-- AlterTable
ALTER TABLE "orders" ALTER COLUMN "total_amount" SET DATA TYPE DECIMAL(16,8),
ALTER COLUMN "platform_fee" SET DATA TYPE DECIMAL(16,8),
ALTER COLUMN "seller_amount" SET DATA TYPE DECIMAL(16,8);

-- AlterTable
ALTER TABLE "payouts" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(16,8);

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "price" SET DATA TYPE DECIMAL(16,8);

-- AlterTable
ALTER TABLE "transactions" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(16,8);

-- AlterTable
ALTER TABLE "wallets" ALTER COLUMN "balance" SET DATA TYPE DECIMAL(16,8);

-- AlterTable
ALTER TABLE "withdrawals" ALTER COLUMN "amount" SET DATA TYPE DECIMAL(16,8);

-- CreateIndex
CREATE INDEX "carts_user_id_idx" ON "carts"("user_id");
