-- AlterTable
ALTER TABLE "disputes" ADD COLUMN     "order_item_id" TEXT;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "delivery_content" TEXT;

-- CreateIndex
CREATE INDEX "disputes_order_item_id_idx" ON "disputes"("order_item_id");

-- AddForeignKey
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_order_item_id_fkey" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
