# Duplicate Tracking Number Prevention

## ✅ Implementation Complete

Tracking numbers are now **enforced to be unique** across the entire system. Duplicate tracking codes are prevented at both the database and application levels.

## How It Works

### 1. Database Level Protection
- **Unique constraint** on `tracking_number` column in `shipments` table
- Constraint name: `shipments_tracking_number_unique`
- Prevents duplicates even if application logic fails

### 2. Application Level Handling
When attempting to create or update a shipment with a duplicate tracking number:

**Response:**
```json
{
  "success": false,
  "error": "Tracking number 1Z999AA10123456784 already exists in the system"
}
```

**HTTP Status:** `409 Conflict`

## API Endpoints Affected

### POST `/api/shipments` (Create Shipment)
- Validates tracking number is unique before creation
- Returns `409 Conflict` if tracking number already exists
- Clear error message indicates which tracking number is duplicated

### PUT `/api/shipments/:id` (Update Shipment)
- Validates tracking number is unique when updating
- Returns `409 Conflict` if trying to change to an existing tracking number
- Allows keeping the same tracking number (no conflict with self)

## Testing

The constraint has been successfully applied:
- ✅ Existing duplicates cleaned up (2 duplicates removed)
- ✅ Database constraint active
- ✅ API error handling implemented
- ✅ No active duplicate tracking numbers in system

## Example Usage

### Creating a Shipment (API)
```bash
curl -X POST http://localhost:3000/api/shipments \
  -H "Content-Type: application/json" \
  -d '{
    "trackingNumber": "1Z999AA10123456784",
    "carrier": "ups"
  }'
```

**First attempt:** ✅ Success (201 Created)  
**Second attempt:** ❌ Error (409 Conflict) - "Tracking number already exists"

### Updating a Shipment (API)
```bash
curl -X PUT http://localhost:3000/api/shipments/abc-123 \
  -H "Content-Type: application/json" \
  -d '{
    "trackingNumber": "1Z999AA10123456784"
  }'
```

**If tracking number exists:** ❌ Error (409 Conflict)  
**If tracking number is unique:** ✅ Success (200 OK)

### Admin Dashboard Experience

When a user tries to add a duplicate tracking number in the admin dashboard:

1. **User enters tracking number** in the "Add Shipment" dialog
2. **Clicks "Create Shipment"**
3. **System checks for duplicates** at the database level
4. **User sees friendly error message:**
   ```
   🔴 Duplicate Tracking Number
   This tracking number already exists in the system. 
   Each tracking number can only be added once.
   ```
5. **User can:**
   - Check if the shipment already exists in the list
   - Verify they entered the correct tracking number
   - Search for the existing shipment using the tracking number

## Benefits

1. **Data Integrity** - One tracking number = one shipment record
2. **No Confusion** - Clear which shipment is the authoritative record
3. **Better UX** - Users get immediate feedback when entering duplicate tracking numbers
4. **Reliable Tracking** - No ambiguity in tracking lookups
5. **Database Enforced** - Protection even if application logic is bypassed

## Maintenance Scripts

### Check for Duplicates
```bash
bun run apps/api/scripts/check-duplicate-tracking-numbers.ts
```

### Clean Up Duplicates (if any)
```bash
bun run apps/api/scripts/cleanup-duplicate-tracking-numbers.ts
```

### Apply Constraint (already applied)
```bash
bun run apps/api/scripts/apply-tracking-unique-constraint.ts
```

## Notes

- Soft-deleted shipments (`is_active = false`) still count toward uniqueness
- To reuse a tracking number, the old record must be permanently deleted first
- The constraint applies to ALL tracking numbers, regardless of tenant
