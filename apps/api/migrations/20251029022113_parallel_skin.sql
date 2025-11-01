ALTER TABLE "leads" DROP CONSTRAINT "leads_tenant_code_user_tenant_code_fk";
--> statement-breakpoint
ALTER TABLE "leads" ALTER COLUMN "tenant_code" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "is_archived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "leads" ADD CONSTRAINT "leads_tenant_code_user_tenant_code_fk" FOREIGN KEY ("tenant_code") REFERENCES "public"."user"("tenant_code") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
