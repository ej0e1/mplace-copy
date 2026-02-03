-- AlterTable
ALTER TABLE "platform_config" ADD COLUMN     "privacy_content" TEXT,
ADD COLUMN     "privacy_version" TEXT NOT NULL DEFAULT '1.0',
ADD COLUMN     "terms_content" TEXT,
ADD COLUMN     "terms_version" TEXT NOT NULL DEFAULT '1.0';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "accepted_marketing_emails" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "accepted_privacy_version" TEXT,
ADD COLUMN     "accepted_terms_version" TEXT,
ADD COLUMN     "reset_password_expires" TIMESTAMP(3),
ADD COLUMN     "reset_password_token" TEXT;
