# Admin Dashboard Error Messages

## Shipment Creation Errors

### Duplicate Tracking Number (409 Conflict)
**When:** User tries to create a shipment with a tracking number that already exists in the system.

**Error Display:**
```
Title: Duplicate Tracking Number
Description: This tracking number already exists in the system. Each tracking number can only be added once.
```

**User Action:** Check if the shipment already exists or verify the tracking number is correct.

---

### Tracking Number Not Found (New)
**When:** The tracking number is not found in the carrier's system or not yet active.

**Error Display:**
```
Title: Tracking Number Not Found
Description: This tracking number was not found in the carrier system. It may be invalid or not yet active. Please verify the number and try again later.
```

**User Action:** Verify the tracking number is correct. If it's a new label, wait 15-30 minutes and try again.

---

### Invalid Tracking Number
**When:** The tracking number format is invalid or not found in the carrier's system.

**Error Display:**
```
Title: Invalid Tracking Number
Description: The tracking number you entered could not be found in the carrier's system. Please double-check the number and try again.
```

**User Action:** Verify the tracking number is correct and try again.

---

### Carrier Connection Failed
**When:** Unable to connect to the shipping carrier's API to validate the tracking number.

**Error Display:**
```
Title: Carrier Connection Failed
Description: We couldn't connect to the shipping carrier to validate this tracking number. Please try again later.
```

**User Action:** Wait a few minutes and try again. If the problem persists, contact support.

---

### User Assignment Failed
**When:** The selected user for assignment doesn't exist or is no longer available.

**Error Display:**
```
Title: User Assignment Failed
Description: The selected user could not be found. Please refresh the page and try again.
```

**User Action:** Refresh the page and select a different user.

---

### Tracking Provider Not Configured
**When:** The tracking provider (Track123 or Shippo) is not properly configured in the system.

**Error Display:**
```
Title: Tracking Provider Not Configured
Description: The tracking provider is not properly configured. Please contact your administrator.
```

**User Action:** Contact system administrator to configure the tracking provider.

---

### Connection Error
**When:** Network connection issues prevent communication with the API server.

**Error Display:**
```
Title: Connection Error
Description: Unable to connect to the server. Please check your internet connection and try again.
```

**User Action:** Check internet connection and try again.

---

## Shipment Update Errors

### Shipment Not Found (404)
**When:** Trying to update or view a shipment that doesn't exist or user doesn't have access to.

**Error Display:**
```
Title: Shipment Not Found
Description: This shipment could not be found. It may have been deleted or you may not have access to it.
```

**User Action:** Verify the shipment exists and you have proper permissions.

---

### Permission Denied (403)
**When:** User doesn't have permission to perform the requested action.

**Error Display:**
```
Title: Permission Denied
Description: You don't have permission to delete shipments. Contact an administrator.
```

**User Action:** Contact administrator for proper permissions.

---

## Best Practices for Error Handling

1. **Always show user-friendly messages** - Avoid technical jargon
2. **Provide actionable guidance** - Tell users what they can do to resolve the issue
3. **Log technical details** - Keep detailed error logs for debugging
4. **Use appropriate toast types** - Error, warning, success, info
5. **Include context** - Help users understand what went wrong and why

## Error Response Format

All API errors follow this format:

```json
{
  "success": false,
  "error": "Human-readable error message"
}
```

HTTP Status Codes:
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (authentication required)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found (resource doesn't exist)
- `409` - Conflict (duplicate resource)
- `500` - Internal Server Error (server-side issues)
