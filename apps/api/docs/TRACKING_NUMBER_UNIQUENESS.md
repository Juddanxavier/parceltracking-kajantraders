# Tracking Number Uniqueness

## Overview

Tracking numbers are now enforced to be unique across the entire system to prevent duplicate shipment entries.

## Changes Made

### 1. Database Schema
- Added unique constraint to `tracking_number` column in the `shipments` table
- Migration file: `20241112000000_add_tracking_number_unique.sql`

### 2. API Error Handling
- Create shipment endpoint now returns `409 Conflict` if tracking number already exists
- Update shipment endpoint now returns `409 Conflict` if trying to change to an existing tracking number
- Clear error messages indicate which tracking number is duplicated

### 3. Validation Scripts
Two utility scripts are provided to help with the migration:

#### Check for Duplicates
```bash
bun run apps/api/scripts/check-duplicate-tracking-numbers.ts
```
This script checks if there are any duplicate tracking numbers in the database before applying the constraint.

#### Clean Up Duplicates
```bash
bun run apps/api/scripts/cleanup-duplicate-tracking-numbers.ts
```
This script automatically resolves duplicates by:
- Keeping the oldest shipment for each tracking number
- Soft-deleting newer duplicates (sets `is_active = false` and `lifecycle = 'deleted'`)

## Migration Steps

1. **Check for existing duplicates:**
   ```bash
   bun run apps/api/scripts/check-duplicate-tracking-numbers.ts
   ```

2. **If duplicates exist, clean them up:**
   ```bash
   bun run apps/api/scripts/cleanup-duplicate-tracking-numbers.ts
   ```

3. **Apply the migration:**
   ```bash
   bun run apps/api/src/db/migrate.ts
   ```
   Or if using a different migration command, run:
   ```bash
   psql $DATABASE_URL -f apps/api/migrations/20241112000000_add_tracking_number_unique.sql
   ```

## API Response Examples

### Creating a Duplicate Shipment
**Request:**
```json
POST /api/shipments
{
  "trackingNumber": "1Z999AA10123456784",
  "carrier": "ups"
}
```

**Response (409 Conflict):**
```json
{
  "success": false,
  "error": "Tracking number 1Z999AA10123456784 already exists in the system"
}
```

### Updating to a Duplicate Tracking Number
**Request:**
```json
PUT /api/shipments/abc-123
{
  "trackingNumber": "1Z999AA10123456784"
}
```

**Response (409 Conflict):**
```json
{
  "success": false,
  "error": "Tracking number 1Z999AA10123456784 already exists in the system"
}
```

## Benefits

1. **Data Integrity**: Prevents accidental duplicate entries
2. **Cleaner Data**: One shipment per tracking number
3. **Better UX**: Clear error messages when duplicates are attempted
4. **Reliable Tracking**: No confusion about which shipment record is the "real" one

## Notes

- The unique constraint is at the database level, providing the strongest guarantee
- Soft-deleted shipments (where `is_active = false`) still count toward uniqueness
- If you need to re-add a tracking number that was previously deleted, you must first permanently delete the old record or reactivate it
