CREATE TABLE IF NOT EXISTS "tenant" (
	"id" text PRIMARY KEY NOT NULL,
	"code" varchar(10) NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "user" RENAME COLUMN "tenant_code" TO "tenant_id";--> statement-breakpoint
ALTER TABLE "leads" RENAME COLUMN "tenant_code" TO "tenant_id";--> statement-breakpoint
ALTER TABLE "leads" DROP CONSTRAINT "leads_tenant_code_user_tenant_code_fk";
--> statement-breakpoint
DROP INDEX IF EXISTS "user_tenant_code_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenant_code_idx" ON "tenant" USING btree ("code");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenant_active_idx" ON "tenant" USING btree ("is_active");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user" ADD CONSTRAINT "user_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "leads" ADD CONSTRAINT "leads_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_tenant_idx" ON "user" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_lead_tenant_id" ON "leads" USING btree ("tenant_id");