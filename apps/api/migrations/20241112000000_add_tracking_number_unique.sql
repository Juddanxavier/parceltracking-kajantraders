-- Add unique constraint to tracking_number to prevent duplicate tracking codes
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_tracking_number_unique" UNIQUE("tracking_number");
