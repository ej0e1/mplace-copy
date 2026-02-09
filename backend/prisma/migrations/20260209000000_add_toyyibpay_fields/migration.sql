-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "toyyibpay_bill_code" TEXT;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "toyyibpay_bill_code" TEXT,
ADD COLUMN     "toyyibpay_ref_no" TEXT;
