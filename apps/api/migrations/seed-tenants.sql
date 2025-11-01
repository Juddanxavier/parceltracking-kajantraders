-- Insert default tenants
INSERT INTO "tenant" ("id", "code", "name", "description", "is_active") VALUES
  (gen_random_uuid(), 'IN', 'India Operations', 'Indian market operations', true),
  (gen_random_uuid(), 'LK', 'Sri Lanka Operations', 'Sri Lankan market operations', true)
ON CONFLICT ("code") DO NOTHING;

-- Update user table to use tenant IDs instead of codes
UPDATE "user" 
SET "tenant_id" = (
  SELECT "id" FROM "tenant" WHERE "code" = "user"."tenant_id"
)
WHERE "tenant_id" IN ('IN', 'LK');

-- Update leads table to use tenant IDs instead of codes  
UPDATE "leads"
SET "tenant_id" = (
  SELECT "id" FROM "tenant" WHERE "code" = "leads"."tenant_id"
)
WHERE "tenant_id" IN ('IN', 'LK');

-- Make tenant_id NOT NULL after data migration
ALTER TABLE "user" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "leads" ALTER COLUMN "tenant_id" SET NOT NULL;