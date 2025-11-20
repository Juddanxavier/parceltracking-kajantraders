# Track123 API v2.1 Changes

## Issue Resolved

**Problem:** "No data received from Track123" - Shipments couldn't be created because the system wasn't finding tracking data.

**Root Cause:** Track123 updated their API response format in v2.1, and our code was looking for data in the old structure.

## API Response Structure Changes

### Old Format (v1.x)
```json
{
  "data": [
    {
      "courierCode": "ups",
      "status": "in_transit",
      "trackInfo": [...]
    }
  ]
}
```

### New Format (v2.1)
```json
{
  "data": {
    "accepted": {
      "content": [
        {
          "localLogisticsInfo": {
            "courierCode": "ups",
            "trackingDetails": [...]
          },
          "trackingStatus": "001",
          "transitStatus": "IN_TRANSIT"
        }
      ]
    }
  }
}
```

## Key Changes

| Field | Old Location | New Location |
|-------|-------------|--------------|
| Tracking Data Array | `data[0]` | `data.accepted.content[0]` |
| Courier Code | `courierCode` | `localLogisticsInfo.courierCode` |
| Tracking Events | `trackInfo[]` | `localLogisticsInfo.trackingDetails[]` |
| Status | `status` | `trackingStatus` or `transitStatus` |
| Event Description | `description` | `eventDetail` |
| Event Location | `location` | `address` |
| Event Time | `time` | `eventTime` or `eventTimeZeroUTC` |

## Code Updates

### 1. Data Extraction
**Before:**
```typescript
const data = result.data?.[0];
```

**After:**
```typescript
const content = result.data?.accepted?.content;
const data = Array.isArray(content) ? content[0] : result.data?.[0];
```

### 2. Courier Code
**Before:**
```typescript
const courierCode = data.courierCode;
```

**After:**
```typescript
const courierCode = data.courierCode || 
                    data.localLogisticsInfo?.courierCode;
```

### 3. Tracking Events
**Before:**
```typescript
const events = data.trackInfo || [];
```

**After:**
```typescript
const events = data.trackInfo || 
               data.localLogisticsInfo?.trackingDetails || 
               [];
```

### 4. Event Mapping
**Before:**
```typescript
{
  timestamp: e.time,
  description: e.description,
  location: e.location
}
```

**After:**
```typescript
{
  timestamp: e.eventTime || e.eventTimeZeroUTC,
  description: e.eventDetail || e.description,
  location: e.address || e.location
}
```

## Testing

### Run Diagnostic Script
```bash
bun run apps/api/scripts/diagnose-track123.ts
```

**Expected Output:**
```
✅ Track123 API is working correctly!
- Courier: ups
- Status: 001
- Events: 4 tracking events
- Latest Event: Drop-Off
```

### Test with Real Tracking Number
```bash
# Use a real, active tracking number
curl -X POST http://localhost:8000/api/shipments \
  -H "Content-Type: application/json" \
  -d '{"trackingNumber": "YOUR_TRACKING_NUMBER"}'
```

## Backward Compatibility

The code now supports **both** old and new API formats:

```typescript
// Tries new format first, falls back to old format
const data = result.data?.accepted?.content[0] || result.data?.[0];

// Checks multiple possible locations
const events = data.trackInfo || 
               data.localLogisticsInfo?.trackingDetails || 
               [];
```

## Common Issues & Solutions

### Issue: "No tracking events yet"
**Cause:** Tracking number is imported but carrier hasn't scanned the package yet.

**Solution:**
- Wait 15-30 minutes after label creation
- Package must be physically scanned by carrier
- Check Track123 dashboard to verify data is available

### Issue: "Tracking number not found"
**Cause:** Invalid tracking number or not yet in carrier system.

**Solution:**
- Verify tracking number is correct
- Ensure tracking number is from a supported carrier
- Wait if it's a newly created label

### Issue: "transitStatus: EXPIRED"
**Cause:** Old tracking number from a completed/expired shipment.

**Solution:**
- Use a current, active tracking number
- This is normal for test tracking numbers

## API Response Examples

### Successful Response with Events
```json
{
  "success": true,
  "carrier": "ups",
  "status": "in_transit",
  "events": [
    {
      "timestamp": "2025-08-20T21:35:41Z",
      "status": "in_transit",
      "description": "Drop-Off",
      "location": "Swainsboro, GA, US",
      "carrier": "ups"
    }
  ],
  "currentLocation": "Swainsboro, GA, US"
}
```

### Response with No Events (Will be Rejected)
```json
{
  "success": true,
  "carrier": "other",
  "status": "pending",
  "events": [],
  "error": "No tracking information available yet"
}
```

## Migration Checklist

- [x] Update data extraction to handle new format
- [x] Update courier code extraction
- [x] Update tracking events extraction
- [x] Update event field mapping
- [x] Add backward compatibility
- [x] Update diagnostic script
- [x] Test with real tracking numbers
- [x] Update documentation

## Related Documentation

- [Track123 Integration Fix](./TRACK123_INTEGRATION_FIX.md) - Original integration guide
- [Tracking Data Validation](./TRACKING_DATA_VALIDATION.md) - Validation requirements
- [Tracking Architecture](./TRACKING_ARCHITECTURE.md) - Overall system design

## Track123 API Documentation

- Official API Docs: https://www.track123.com/api-docs
- API Version: v2.1
- Endpoint: `https://api.track123.com/gateway/open-api/tk/v2.1/`
