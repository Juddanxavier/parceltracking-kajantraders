# Error Handling Implementation - Duplicate Tracking Numbers

## ✅ Problem Solved

When a duplicate tracking number exists in the database, the system now displays a **user-friendly error message** instead of "Internal server error".

## Implementation Details

### Issue
Drizzle ORM wraps PostgreSQL errors in a `DrizzleQueryError` object, placing the actual database error in the `cause` property. This meant our error handling code wasn't detecting the duplicate constraint violation.

### Solution
Updated error handling to check both the error itself and its `cause` property:

```typescript
} catch (dbError: any) {
  // Drizzle ORM wraps database errors, so check both the error and its cause
  const actualError = dbError.cause || dbError;

  // Handle duplicate tracking number error
  if (actualError.code === '23505') {
    if (actualError.constraint === 'shipments_tracking_number_unique') {
      logger.warn('Duplicate tracking number attempt', {
        trackingNumber: validatedBody.trackingNumber,
        detail: actualError.detail,
      });
      set.status = 409;
      return {
        success: false,
        error: `Tracking number ${validatedBody.trackingNumber} already exists in the system`,
      };
    }
  }
}
```

## Error Handling Flow

### 1. Database Constraint Violation
```
PostgreSQL Error:
- Code: 23505 (unique_violation)
- Constraint: shipments_tracking_number_unique
- Detail: Key (tracking_number)=(1Z999AA10123456784) already exists.
```

### 2. Drizzle ORM Wrapping
```typescript
DrizzleQueryError {
  message: "Failed query: insert into...",
  cause: {
    code: '23505',
    constraint: 'shipments_tracking_number_unique',
    detail: 'Key (tracking_number)=(1Z999AA10123456784) already exists.'
  }
}
```

### 3. API Error Handling
```typescript
const actualError = dbError.cause || dbError;

if (actualError.code === '23505' && 
    actualError.constraint === 'shipments_tracking_number_unique') {
  // Return user-friendly error
  return {
    success: false,
    error: "Tracking number 1Z999AA10123456784 already exists in the system"
  };
}
```

### 4. HTTP Response
```json
{
  "success": false,
  "error": "Tracking number 1Z999AA10123456784 already exists in the system"
}
```
**Status Code:** `409 Conflict`

### 5. Admin Dashboard Display
```
🔴 Duplicate Tracking Number
This tracking number already exists in the system. 
Each tracking number can only be added once.
```

## Comprehensive Error Handling

The implementation now handles multiple database error types:

| Error Code | Constraint | HTTP Status | User Message |
|------------|-----------|-------------|--------------|
| 23505 | `shipments_tracking_number_unique` | 409 | "Tracking number XXX already exists in the system" |
| 23505 | Other unique constraints | 409 | "A shipment with this information already exists" |
| 23503 | Foreign key violations | 400 | "Invalid reference: The specified user or tenant does not exist" |
| Other | Any | 500 | "Failed to create/update shipment due to a database error" |

## Testing

### Automated Test
Run the test script to verify error handling:

```bash
bun run apps/api/scripts/test-duplicate-error-message.ts
```

**Expected Output:**
```
✅ Database correctly rejected duplicate
✅ Correct constraint name detected
✅ API will return: "Tracking number XXX already exists in the system"
✅ All tests passed! Error messages are working correctly.
```

### Manual Testing

1. **Create a shipment** with tracking number `TEST123456`
2. **Try to create another** with the same tracking number
3. **Verify response:**
   - Status: `409 Conflict`
   - Error: "Tracking number TEST123456 already exists in the system"
   - **NOT** "Internal server error"

## Benefits

✅ **User-Friendly** - Clear, actionable error messages  
✅ **Proper HTTP Status** - 409 Conflict instead of 500 Internal Server Error  
✅ **Detailed Logging** - Logs include constraint details for debugging  
✅ **Consistent Handling** - Same pattern for create and update endpoints  
✅ **ORM-Aware** - Handles Drizzle ORM's error wrapping correctly  

## Files Modified

- `apps/api/src/shipments/shipmentsRouter.ts` - Updated error handling in create and update endpoints
- `apps/admin/app/(dashboard)/shipments/shipments-client.tsx` - Added duplicate error detection
- `apps/api/scripts/test-duplicate-error-message.ts` - Automated test for error handling

## Related Documentation

- [Duplicate Tracking Prevention](./DUPLICATE_TRACKING_PREVENTION.md) - Overall implementation
- [Admin Error Messages](../../admin/docs/ERROR_MESSAGES.md) - User-facing error messages
- [Duplicate Tracking Handling](../../admin/docs/DUPLICATE_TRACKING_HANDLING.md) - Frontend implementation
