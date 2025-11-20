# Tracking Data Validation

## Overview

The system now requires valid tracking data from the carrier API before allowing shipment creation. This prevents creating shipments with tracking numbers that don't exist or aren't yet active in the carrier's system.

## Validation Rules

### Required Data
A shipment can only be created if **at least one** of the following conditions is met:

1. **Has Tracking Events**: The carrier API returns at least one tracking event
2. **Has Carrier Information**: The carrier is identified (not "other")

### Rejected Scenarios

❌ **No Data from Carrier**
- Tracking number not found in carrier system
- Tracking number not yet active
- Invalid tracking number format

## Implementation

### Backend Validation

Location: `apps/api/src/shipments/shipmentsRouter.ts`

```typescript
// Require actual tracking data from the carrier
const hasTrackingData = trackingData.events && trackingData.events.length > 0;
const hasCarrierInfo = trackingData.carrier && trackingData.carrier !== 'other';

if (!hasTrackingData && !hasCarrierInfo) {
  return {
    success: false,
    error: 'Tracking number not found in carrier system. The tracking number may be invalid or not yet active.'
  };
}
```

### Tracking Service

Location: `apps/api/src/services/tracking.ts`

When Track123 returns no data:

```typescript
if (!data) {
  logger.warn(`No tracking data found for ${trackingNumber}`);
  return {
    success: true, // API call succeeded
    carrier: 'other',
    status: 'pending',
    events: [],
    error: 'No tracking information available yet'
  };
}
```

## User Experience

### Scenario 1: Valid Tracking Number
```
User enters: 1Z999AA10123456784
↓
Track123 API returns: Carrier=UPS, Events=3
↓
✅ Shipment created successfully
```

### Scenario 2: Invalid/Not Yet Active Tracking Number
```
User enters: INVALID123456
↓
Track123 API returns: No data
↓
❌ Error: "Tracking Number Not Found"
Description: "This tracking number was not found in the carrier system. 
It may be invalid or not yet active. Please verify the number and try again later."
```

### Scenario 3: API Connection Failed
```
User enters: 1Z999AA10123456784
↓
Track123 API: Connection timeout
↓
❌ Error: "Carrier Connection Failed"
Description: "We couldn't connect to the shipping carrier to validate 
this tracking number. Please try again later."
```

## Error Messages

### API Response (400 Bad Request)
```json
{
  "success": false,
  "error": "Tracking number not found in carrier system. The tracking number may be invalid or not yet active. Please verify the number and try again later."
}
```

### Admin Dashboard Display
```
🔴 Tracking Number Not Found

This tracking number was not found in the carrier system. 
It may be invalid or not yet active. Please verify the 
number and try again later.
```

## Benefits

✅ **Data Quality** - Only shipments with valid tracking data are created  
✅ **User Feedback** - Clear explanation when tracking numbers aren't found  
✅ **Prevents Clutter** - No "pending" shipments with no data  
✅ **Better UX** - Users know immediately if a tracking number is invalid  
✅ **Reduces Support** - Fewer questions about shipments with no tracking info  

## Edge Cases

### Newly Created Tracking Numbers
Some carriers may take time to activate tracking numbers after label creation.

**Recommendation**: Wait 15-30 minutes after label creation before adding to the system.

**User Message**: "The tracking number may not yet be active. Please try again in 15-30 minutes."

### Pre-Shipment Tracking Numbers
Some carriers provide tracking numbers before the package is picked up.

**Behavior**: These will be rejected until the carrier has at least one event (e.g., "Label Created" or "Picked Up").

## Testing

### Manual Test Cases

1. **Valid Tracking Number**
   - Input: Active UPS tracking number
   - Expected: ✅ Shipment created

2. **Invalid Tracking Number**
   - Input: Random string "INVALID123"
   - Expected: ❌ "Tracking Number Not Found"

3. **Not Yet Active**
   - Input: Newly created label (< 15 min old)
   - Expected: ❌ "Tracking Number Not Found"

4. **API Failure**
   - Scenario: Track123 API down
   - Expected: ❌ "Carrier Connection Failed"

### Automated Testing

```bash
# Test tracking validation
bun run apps/api/scripts/test-tracking-validation.ts
```

## Configuration

No configuration needed. Validation is always active.

To disable validation (not recommended):
- Comment out the validation block in `shipmentsRouter.ts`
- This will allow creating shipments without tracking data

## Related Documentation

- [Tracking Architecture](./TRACKING_ARCHITECTURE.md) - Overall tracking system
- [Error Handling](./ERROR_HANDLING_IMPLEMENTATION.md) - Error handling patterns
- [Track123 Integration](./TRACK123_INTEGRATION_FIX.md) - Track123 API details
