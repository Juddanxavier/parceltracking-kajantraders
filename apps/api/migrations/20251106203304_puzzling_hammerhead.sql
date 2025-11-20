ALTER TABLE "shipments" ADD COLUMN "customer_name" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "customer_email" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "customer_phone" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "customer_whatsapp" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "notification_preferences" json;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "last_notification_sent" timestamp;--> statement-breakpoint
ALTER TABLE "shipments" ADD COLUMN "notification_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_customer_email_idx" ON "shipments" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_customer_phone_idx" ON "shipments" USING btree ("customer_phone");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shipment_last_notification_sent_idx" ON "shipments" USING btree ("last_notification_sent");