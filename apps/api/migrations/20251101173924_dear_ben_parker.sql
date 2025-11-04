CREATE TYPE "public"."carrier" AS ENUM('fedex', 'ups', 'dhl', 'usps');--> statement-breakpoint
CREATE TYPE "public"."shipment_status" AS ENUM('pending', 'in_transit', 'delivered', 'exception', 'cancelled');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "shipments" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text,
	"user_id" text NOT NULL,
	"tracking_number" text NOT NULL,
	"whitelabel_code" text NOT NULL,
	"carrier" "carrier" NOT NULL,
	"origin_address" json NOT NULL,
	"destination_address" json NOT NULL,
	"status" "shipment_status" DEFAULT 'pending' NOT NULL,
	"current_location" text,
	"estimated_delivery" timestamp,
	"actual_delivery" timestamp,
	"tracking_events" json DEFAULT '[]'::json,
	"webhook_data" json,
	"last_tracked" timestamp,
	"metadata" json,
	"access_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shipments_whitelabel_code_unique" UNIQUE("whitelabel_code")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "shipments" ADD CONSTRAINT "shipments_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "shipments" ADD CONSTRAINT "shipments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_tenant_idx" ON "shipments" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_user_idx" ON "shipments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_tracking_number_idx" ON "shipments" USING btree ("tracking_number");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_whitelabel_code_idx" ON "shipments" USING btree ("whitelabel_code");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_carrier_idx" ON "shipments" USING btree ("carrier");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_status_idx" ON "shipments" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_created_at_idx" ON "shipments" USING btree ("created_at");