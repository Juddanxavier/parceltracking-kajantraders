-- Migration: Update carrier enum and add tracking_provider field
-- Date: 2024-11-11
-- 
-- This migration clarifies the distinction between:
-- - carrier: The actual shipping carrier (FedEx, UPS, DHL, etc.)
-- - tracking_provider: The API service used for tracking (track123 or shippo)

-- Step 1: Add tracking_provider column
ALTER TABLE shipments 
ADD COLUMN IF NOT EXISTS tracking_provider TEXT NOT NULL DEFAULT 'track123';

-- Step 2: Set tracking_provider based on existing data
-- All existing shipments will use track123 as the default provider
UPDATE shipments 
SET tracking_provider = 'track123';

-- Step 3: Add new carrier values to the enum
ALTER TYPE carrier ADD VALUE IF NOT EXISTS 'china_post';
ALTER TYPE carrier ADD VALUE IF NOT EXISTS 'sf_express';
ALTER TYPE carrier ADD VALUE IF NOT EXISTS 'yunexpress';
ALTER TYPE carrier ADD VALUE IF NOT EXISTS '4px';
ALTER TYPE carrier ADD VALUE IF NOT EXISTS 'yanwen';
ALTER TYPE carrier ADD VALUE IF NOT EXISTS 'other';

-- Step 4: Make carrier column nullable (Track123 auto-detects it)
ALTER TABLE shipments 
ALTER COLUMN carrier DROP NOT NULL;

-- Step 5: Update existing shipments - carrier stays as is (fedex, ups, dhl, usps are valid carriers)
-- No changes needed to existing carrier values

-- Note: 
-- - carrier field now represents the actual shipping carrier (FedEx, UPS, etc.)
-- - tracking_provider field represents which API we use (track123 or shippo)
-- - For Track123, carrier can be NULL initially and will be populated when detected
-- - For Shippo, carrier should be specified when creating shipments
