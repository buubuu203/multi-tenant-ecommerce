-- AlterTable
ALTER TABLE "branding" ADD COLUMN IF NOT EXISTS "seasonalEffect" TEXT DEFAULT 'auto';
