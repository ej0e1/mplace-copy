-- AlterTable
ALTER TABLE "platform_config" ADD COLUMN "terms_updated_at" TIMESTAMP(3),
ADD COLUMN "privacy_updated_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "users" ADD COLUMN "accepted_terms_at" TIMESTAMP(3),
ADD COLUMN "accepted_privacy_at" TIMESTAMP(3);
