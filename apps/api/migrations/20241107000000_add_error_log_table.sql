-- Create error_log table for centralized error logging
CREATE TABLE IF NOT EXISTS "error_log" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"correlation_id" text NOT NULL,
	"error_code" text NOT NULL,
	"error_message" text NOT NULL,
	"error_details" jsonb,
	"stack_trace" text,
	"user_id" text,
	"tenant_id" text,
	"endpoint" text,
	"method" text,
	"request_body" jsonb,
	"user_agent" text,
	"ip_address" text,
	"status_code" integer,
	"resolved" boolean DEFAULT false,
	"resolved_at" timestamp,
	"resolved_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS "idx_error_log_correlation_id" ON "error_log" ("correlation_id");
CREATE INDEX IF NOT EXISTS "idx_error_log_created_at" ON "error_log" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_error_log_error_code" ON "error_log" ("error_code");
CREATE INDEX IF NOT EXISTS "idx_error_log_user_id" ON "error_log" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_error_log_tenant_id" ON "error_log" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_error_log_endpoint" ON "error_log" ("endpoint");
CREATE INDEX IF NOT EXISTS "idx_error_log_resolved" ON "error_log" ("resolved");

-- Add foreign key constraints if the referenced tables exist
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user') THEN
        ALTER TABLE "error_log" ADD CONSTRAINT "error_log_user_id_fkey" 
        FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenant') THEN
        ALTER TABLE "error_log" ADD CONSTRAINT "error_log_tenant_id_fkey" 
        FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id") ON DELETE SET NULL;
    END IF;
END $$;