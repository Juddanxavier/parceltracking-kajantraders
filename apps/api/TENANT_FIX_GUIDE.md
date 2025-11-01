# Tenant Country Fix Guide

## 🐛 Problem Description

The leads table is showing "No country" in the "Created By" column instead of proper country names. This happens when:

1. The tenant table is empty (not seeded)
2. Users don't have tenant associations
3. Leads don't have tenant associations
4. The API joins are not working properly

## 🔍 Diagnosis

Run this command to check the current state:

```bash
cd apps/api
npm run debug:tenants
```

This will show you:
- How many tenants exist
- How many users have/don't have tenant associations  
- How many leads have/don't have tenant associations
- Sample API query results

## 🚀 Step-by-Step Fix

### Step 1: Seed the Tenant Table

```bash
cd apps/api
npm run seed:tenants
```

This creates 25 countries across 7 regions with proper country codes.

### Step 2: Fix Tenant Associations

```bash
cd apps/api
npm run fix:tenants
```

This script will:
- Assign a default tenant (India) to users without tenant associations
- Assign tenant associations to leads without them
- Sync lead tenants with their creator's tenant
- Provide detailed feedback on what was fixed

### Step 3: Verify the Fix

```bash
cd apps/api
npm run debug:tenants
```

You should now see:
- ✅ Tenants populated (25 countries)
- ✅ Users with tenant associations
- ✅ Leads with tenant associations
- ✅ API query returning proper country data

## 🎯 Expected Result

After running the fix, the leads table should show:

**Before:**
```
John Doe
🌍 No country
```

**After:**
```
John Doe  
🌍 India (IN)
```

## 🔧 Manual Fix (Alternative)

If the automated scripts don't work, you can manually fix the associations:

### 1. Check Current State
```sql
-- Check tenants
SELECT code, name FROM tenant ORDER BY name;

-- Check users without tenants
SELECT id, name, email, tenant_id FROM "user" WHERE tenant_id IS NULL;

-- Check leads without tenants  
SELECT id, destination, tenant_id FROM leads WHERE tenant_id IS NULL;
```

### 2. Assign Default Tenant
```sql
-- Get a tenant ID (e.g., India)
SELECT id FROM tenant WHERE code = 'IN';

-- Update users without tenant (replace 'TENANT_ID' with actual ID)
UPDATE "user" SET tenant_id = 'TENANT_ID' WHERE tenant_id IS NULL;

-- Update leads without tenant
UPDATE leads SET tenant_id = 'TENANT_ID' WHERE tenant_id IS NULL;
```

### 3. Sync Leads with User Tenants
```sql
-- Update leads to match their creator's tenant
UPDATE leads 
SET tenant_id = u.tenant_id 
FROM "user" u 
WHERE leads.user_id = u.id 
AND leads.tenant_id IS NULL 
AND u.tenant_id IS NOT NULL;
```

## 🧪 Testing the API

You can test the API query directly:

```sql
SELECT 
  l.id,
  l.destination,
  l.origin,
  u.name as user_name,
  u.email as user_email,
  t.name as tenant_name,
  t.code as tenant_code
FROM leads l
LEFT JOIN "user" u ON l.user_id = u.id  
LEFT JOIN tenant t ON l.tenant_id = t.id
LIMIT 5;
```

This should return results with proper tenant_name and tenant_code values.

## 📋 Available Scripts

| Script | Purpose |
|--------|---------|
| `npm run seed:tenants` | Populate tenant table with 25 countries |
| `npm run fix:tenants` | Fix user and lead tenant associations |
| `npm run debug:tenants` | Diagnose current tenant data state |

## 🔍 Troubleshooting

### Issue: "No tenants found"
**Solution:** Run `npm run seed:tenants`

### Issue: "Users without tenant associations"  
**Solution:** Run `npm run fix:tenants`

### Issue: "API still returns null tenant data"
**Possible causes:**
1. Database connection issues
2. Drizzle ORM schema mismatch
3. API server needs restart

**Solutions:**
1. Restart the API server: `npm run dev`
2. Check database connection
3. Verify schema is up to date: `npm run db:push`

### Issue: "Frontend still shows 'No country'"
**Possible causes:**
1. Frontend cache
2. API not returning updated data
3. Type mismatch in frontend

**Solutions:**
1. Hard refresh the browser (Ctrl+F5)
2. Check browser network tab for API responses
3. Verify Lead type includes tenantName and tenantCode

## 🎉 Success Indicators

You'll know the fix worked when:

1. ✅ `npm run debug:tenants` shows all associations are proper
2. ✅ API responses include `tenantName` and `tenantCode` fields
3. ✅ Frontend displays country names with globe icons
4. ✅ No more "No country" messages in the leads table

The fix ensures proper country identification for all leads based on their tenant associations, providing better geographic context for the parcel tracking system.