CREATE TABLE "site_announcements" (
  "id" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "text" TEXT NOT NULL,
  "font_size" TEXT NOT NULL,
  "font_weight" TEXT NOT NULL,
  "text_color" TEXT NOT NULL,
  "background_color" TEXT NOT NULL,
  "icon" TEXT,
  "link" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "site_announcements_pkey" PRIMARY KEY ("id")
);
