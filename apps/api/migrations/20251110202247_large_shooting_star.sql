ALTER TABLE "shipments" ALTER COLUMN "carrier" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "tracking_provider" text DEFAULT 'track123' NOT NULL;--> statement-breakpoint
ALTER TABLE "public"."shipments" ALTER COLUMN "carrier" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."carrier";--> statement-breakpoint
CREATE TYPE "public"."carrier" AS ENUM('fedex', 'ups', 'usps', 'dhl', 'china_post', 'sf_express', 'yunexpress', '4px', 'yanwen', 'other');--> statement-breakpoint
ALTER TABLE "public"."shipments" ALTER COLUMN "carrier" SET DATA TYPE "public"."carrier" USING "carrier"::"public"."carrier";