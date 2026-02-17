ALTER TABLE "orders"
ADD COLUMN "senangpay_order_id" TEXT,
ADD COLUMN "senangpay_transaction_id" TEXT,
ADD COLUMN "paid_at" TIMESTAMP(3);

CREATE INDEX "orders_senangpay_order_id_idx" ON "orders"("senangpay_order_id");
