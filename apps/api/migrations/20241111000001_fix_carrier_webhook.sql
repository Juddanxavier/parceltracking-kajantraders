-- Migration: Fix carrier enum to handle webhook edge cases
-- Date: 2024-11-11
-- 
-- This migration ensures the carrier enum doesn't conflict with tracking provider names
-- The webhook endpoint should use tracking_provider, not carrier, in the URL

-- Step 1: Clean up any invalid carrier values (like 'shippo' which is a provider, not a carrier)
UPDATE shipments 
SET carrier = NULL 
WHERE carrier NOT IN ('fedex', 'ups', 'usps', 'dhl', 'china_post', 'sf_express', 'yunexpress', '4px', 'yanwen', 'other')
AND carrier IS NOT NULL;

-- Step 2: Verify all existing carriers are now valid
DO $$
BEGIN
  -- Check for any remaining invalid carrier values
  IF EXISTS (
    SELECT 1 FROM shipments 
    WHERE carrier NOT IN ('fedex', 'ups', 'usps', 'dhl', 'china_post', 'sf_express', 'yunexpress', '4px', 'yanwen', 'other')
    AND carrier IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Found invalid carrier values in shipments table';
  END IF;
END $$;

-- Step 3: Add index on tracking_provider for webhook lookups
CREATE INDEX IF NOT EXISTS shipment_tracking_provider_idx ON shipments(tracking_provider);

-- Step 4: Add composite index for webhook queries (tracking_number + tracking_provider)
CREATE INDEX IF NOT EXISTS shipment_tracking_lookup_idx ON shipments(tracking_number, tracking_provider);
