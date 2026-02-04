-- Update DisputeStatus enum values and migrate data
CREATE TYPE "DisputeStatus_new" AS ENUM (
  'open',
  'seller_responded',
  'escalated',
  'resolved_by_seller',
  'resolved_by_admin'
);

ALTER TABLE "disputes"
ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "disputes"
ALTER COLUMN "status" TYPE "DisputeStatus_new"
USING (
  CASE
    WHEN "status" = 'resolved' THEN 'resolved_by_admin'
    WHEN "status" = 'closed' THEN 'resolved_by_admin'
    WHEN "status" = 'in_review' THEN 'escalated'
    ELSE "status"::text
  END::"DisputeStatus_new"
);

DROP TYPE "DisputeStatus";
ALTER TYPE "DisputeStatus_new" RENAME TO "DisputeStatus";

ALTER TABLE "disputes"
ALTER COLUMN "status" SET DEFAULT 'open';
