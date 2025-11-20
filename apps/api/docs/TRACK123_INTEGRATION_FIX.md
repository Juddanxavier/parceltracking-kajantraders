# Track123 Integration Fix

## Issues Fixed

### 1. Carrier Enum Error
**Problem**: Webhook endpoint was using `/webhook/:carrier` and trying to match "shippo" as a carrier value, but "shippo" is a tracking provider, not a carrier.

**Solution**: 
- Changed webhook endpoint from `/webhook/:carrier` to `/webhook/:provider`
- Updated query to match by `trackingProvider` instead of `carrier`
- Created migration to clean up invalid carrier values and add indexes

### 2. Track123 API 401 Error
**Problem**: Track123 API was returning 401 authentication error due to incorrect endpoint and API format.

**Solution**:
- Fixed endpoint from `https://api.track123.com/gateway/open-api/` to `https://api.track123.com`
- Updated API call to use correct Track123 format:
  - Changed from GET `/v1/trackings/{trackingNumber}` 
  - To POST `/tracking/create` with body `{ tracking_number: "..." }`
- Updated response parsing to match Track123's actual API response structure
- Updated status mapping to include Track123's delivery_status values: `pending`, `notfound`, `transit`, `pickup`, `undelivered`, `delivered`, `expired`

## API Documentation Reference
Track123 API Docs: https://docs.track123.com/reference/request

## Changes Made

### Files Modified
1. `apps/api/src/shipments/shipmentsRouter.ts` - Updated webhook endpoint
2. `apps/api/src/services/tracking.ts` - Fixed Track123 API integration
3. `apps/api/.env` - Corrected TRACK123_API_ENDPOINT
4. `.env.example` - Added Track123 configuration
5. `apps/api/.env.example` - Added Track123 configuration

### Files Created
1. `apps/api/migrations/20241111000001_fix_carrier_webhook.sql` - Migration to fix carrier values
2. `apps/api/scripts/run-carrier-fix-migration.ts` - Script to run the migration

## Track123 API Format

### Request
```bash
POST https://api.track123.com/tracking/create
Headers:
  Content-Type: application/json
  Track123-Api-Key: your_api_key
Body:
  {
    "tracking_number": "1234567890"
  }
```

### Response Structure
```json
{
  "data": {
    "tracking_number": "1234567890",
    "carrier_code": "fedex",
    "provider_name": "FedEx",
    "delivery_status": "transit",
    "tracking_detail": [
      {
        "time_utc": "2024-11-12T10:00:00Z",
        "stage": "transit",
        "description": "Package in transit",
        "location": "New York, NY"
      }
    ],
    "origin_info": {
      "city": "Los Angeles",
      "state": "CA",
      "country": "US"
    },
    "destination_info": {
      "city": "New York",
      "state": "NY",
      "country": "US"
    }
  }
}
```

## Webhook Endpoints

### Old (Incorrect)
- `/shipments/webhook/fedex`
- `/shipments/webhook/shippo` ❌ (shippo is not a carrier)

### New (Correct)
- `/shipments/webhook/track123` ✅
- `/shipments/webhook/shippo` ✅

The webhook now correctly identifies the tracking provider (track123 or shippo) rather than the shipping carrier (FedEx, UPS, etc.).
