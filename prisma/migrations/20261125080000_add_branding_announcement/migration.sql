-- AlterTable
ALTER TABLE "branding" ADD COLUMN IF NOT EXISTS "announcementText" TEXT;
ALTER TABLE "branding" ADD COLUMN IF NOT EXISTS "announcementUrl" TEXT;
