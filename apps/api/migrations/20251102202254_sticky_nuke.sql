CREATE TYPE "public"."lead_lifecycle" AS ENUM('active', 'completed', 'archived', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."shipment_lifecycle" AS ENUM('active', 'completed', 'archived', 'deleted');--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "lifecycle" "lead_lifecycle" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "archived_at" timestamp;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "failed_at" timestamp;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "assigned_to" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "slug" text NOT NULL;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "lifecycle" "shipment_lifecycle" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "archived_at" timestamp;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "expires_at" timestamp;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "shipments" ADD CONSTRAINT "shipments_assigned_to_user_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_assigned_to_idx" ON "shipments" USING btree ("assigned_to");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_slug_idx" ON "shipments" USING btree ("slug");--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_slug_unique" UNIQUE("slug");