CREATE TABLE IF NOT EXISTS "notification_log" (
	"id" text PRIMARY KEY NOT NULL,
	"shipment_id" text NOT NULL,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"recipient" text NOT NULL,
	"message_id" text,
	"provider" text NOT NULL,
	"success" boolean NOT NULL,
	"error_message" text,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"sent_at" timestamp DEFAULT now() NOT NULL,
	"tenant_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notification_log" ADD CONSTRAINT "notification_log_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notification_log" ADD CONSTRAINT "notification_log_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_log_shipment_id_idx" ON "notification_log" USING btree ("shipment_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_log_sent_at_idx" ON "notification_log" USING btree ("sent_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_log_tenant_id_idx" ON "notification_log" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_log_channel_idx" ON "notification_log" USING btree ("channel");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_log_success_idx" ON "notification_log" USING btree ("success");