ALTER TYPE "public"."carrier" ADD VALUE 'shippo';--> statement-breakpoint
ALTER TABLE "shipments" ALTER COLUMN "origin_address" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "shipments" ALTER COLUMN "destination_address" DROP NOT NULL;