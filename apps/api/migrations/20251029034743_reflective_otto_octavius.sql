ALTER TABLE "user" ALTER COLUMN "tenant_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ALTER COLUMN "tenant_id" DROP NOT NULL;