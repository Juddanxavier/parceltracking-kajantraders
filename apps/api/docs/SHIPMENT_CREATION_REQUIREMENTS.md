# Shipment Creation Requirements

## Overview

This document outlines all requirements and validations that must pass before a shipment can be created in the system.

## Required Validations

### 1. ✅ Authentication & Authorization
- User must be authenticated
- User must have `admin` or `moderator` role
- User must belong to a valid tenant (if multi-tenant)

**Error:** `403 Forbidden` - "Only admins and moderators can create shipments"

---

### 2. ✅ Tracking Provider Configuration
- Default tracking provider must be configured (Track123 or Shippo)
- API keys must be present and valid

**Error:** `400 Bad Request` - "Tracking provider is not properly configured"

---

### 3. ✅ Tracking Number Uniqueness
- Tracking number must not already exist in the database
- Enforced at database level with unique constraint

**Error:** `409 Conflict` - "Tracking number XXX already exists in the system"

---

### 4. ✅ Tracking Data Validation (NEW)
- Carrier API must return valid tracking data
- Must have either:
  - At least one tracking event, OR
  - Identified carrier (not "other")

**Error:** `400 Bad Request` - "Tracking number not found in carrier system"

**Why:** Prevents creating shipments with invalid or not-yet-active tracking numbers

---

### 5. ✅ User Assignment Validation
- If `assignedTo` is provided, user must exist
- Assigned user must be in the same tenant (if applicable)

**Error:** `400 Bad Request` - "Assigned user not found"

---

### 6. ✅ Input Sanitization
- Tracking number is sanitized to prevent XSS
- All user inputs are validated against schema

**Error:** `400 Bad Request` - Validation error message

---

## Validation Flow

```
┌─────────────────────────────────────┐
│ 1. Authentication Check             │
│    ✓ User logged in?                │
│    ✓ Has admin/moderator role?      │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ 2. Provider Configuration Check     │
│    ✓ Track123/Shippo configured?    │
│    ✓ API keys present?               │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ 3. Input Validation                 │
│    ✓ Tracking number format valid?  │
│    ✓ Assigned user exists?           │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ 4. Carrier API Validation (NEW)     │
│    ✓ Call Track123/Shippo API       │
│    ✓ Tracking data received?        │
│    ✓ Has events or carrier info?    │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ 5. Uniqueness Check                 │
│    ✓ Tracking number unique?        │
│    ✓ Database constraint check       │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│ 6. Create Shipment                  │
│    ✓ Insert into database            │
│    ✓ Send notifications              │
│    ✓ Return success                  │
└─────────────────────────────────────┘
```

## Example Scenarios

### ✅ Successful Creation

**Input:**
```json
{
  "trackingNumber": "1Z999AA10123456784",
  "assignedTo": "user-123"
}
```

**Validation Steps:**
1. ✅ User is admin
2. ✅ Track123 configured
3. ✅ Input valid
4. ✅ Track123 returns: carrier=UPS, events=3
5. ✅ Tracking number unique
6. ✅ Shipment created

**Response:** `201 Created`

---

### ❌ Invalid Tracking Number

**Input:**
```json
{
  "trackingNumber": "INVALID123"
}
```

**Validation Steps:**
1. ✅ User is admin
2. ✅ Track123 configured
3. ✅ Input valid
4. ❌ Track123 returns: No data
5. ⏹️ Stopped - validation failed

**Response:** `400 Bad Request`
```json
{
  "success": false,
  "error": "Tracking number not found in carrier system. The tracking number may be invalid or not yet active."
}
```

---

### ❌ Duplicate Tracking Number

**Input:**
```json
{
  "trackingNumber": "1Z999AA10123456784"
}
```

**Validation Steps:**
1. ✅ User is admin
2. ✅ Track123 configured
3. ✅ Input valid
4. ✅ Track123 returns: carrier=UPS, events=3
5. ❌ Tracking number already exists
6. ⏹️ Stopped - database constraint violation

**Response:** `409 Conflict`
```json
{
  "success": false,
  "error": "Tracking number 1Z999AA10123456784 already exists in the system"
}
```

---

### ❌ Not Yet Active Tracking Number

**Input:**
```json
{
  "trackingNumber": "1Z999AA10123456789"
}
```

**Validation Steps:**
1. ✅ User is admin
2. ✅ Track123 configured
3. ✅ Input valid
4. ❌ Track123 returns: No data (label just created)
5. ⏹️ Stopped - no tracking data

**Response:** `400 Bad Request`
```json
{
  "success": false,
  "error": "Tracking number not found in carrier system. The tracking number may be invalid or not yet active. Please verify the number and try again later."
}
```

**User Action:** Wait 15-30 minutes and try again

---

## Best Practices

### For Users
1. **Verify tracking numbers** before entering them
2. **Wait for activation** - New labels may take 15-30 minutes to activate
3. **Check for duplicates** - Search existing shipments first
4. **Use correct format** - Follow carrier-specific formats

### For Developers
1. **Always validate** - Never skip validation steps
2. **Log failures** - Track why shipments fail to create
3. **User-friendly errors** - Provide actionable error messages
4. **Monitor API health** - Track carrier API success rates

### For Administrators
1. **Configure providers** - Ensure Track123/Shippo is properly set up
2. **Monitor failures** - Review logs for patterns
3. **Update documentation** - Keep carrier-specific info current
4. **Train users** - Educate on tracking number requirements

## Configuration

### Environment Variables Required

```env
# Tracking Provider (required)
DEFAULT_TRACKING_PROVIDER=track123

# Track123 Configuration
TRACK123_API_KEY=your_api_key_here
TRACK123_API_ENDPOINT=https://api.track123.com

# OR Shippo Configuration
SHIPPO_API_KEY=your_api_key_here
SHIPPO_API_ENDPOINT=https://api.goshippo.com/v1
```

### Feature Flags

Currently, all validations are always active. No feature flags available.

## Monitoring

### Key Metrics to Track

1. **Validation Failure Rate**
   - Track which validation step fails most often
   - Identify problematic tracking numbers

2. **Carrier API Success Rate**
   - Monitor Track123/Shippo API availability
   - Track response times

3. **Duplicate Attempts**
   - How often users try to add duplicates
   - May indicate UX issues

4. **Not-Yet-Active Failures**
   - Track how many fail due to timing
   - May need to adjust user guidance

## Related Documentation

- [Tracking Data Validation](./TRACKING_DATA_VALIDATION.md) - Detailed validation logic
- [Error Handling](./ERROR_HANDLING_IMPLEMENTATION.md) - Error handling patterns
- [Duplicate Prevention](./DUPLICATE_TRACKING_PREVENTION.md) - Uniqueness enforcement
- [Tracking Architecture](./TRACKING_ARCHITECTURE.md) - Overall system design
