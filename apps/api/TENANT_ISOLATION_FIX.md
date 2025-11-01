# Tenant Isolation Fix Guide

## 🐛 Problem: "Other Tenant IDs Not Working"

This issue occurs when the tenant isolation is too restrictive, preventing users from seeing leads they should have access to. The current implementation filters leads by:

1. **User's tenant ID** - Users can only see leads from their own tenant
2. **User role** - Non-admin users can only see their own leads
3. **Lead ownership** - Additional restrictions based on who created the lead

## 🔍 Diagnosis

Run these commands to understand the issue:

```bash
cd apps/api

# Check overall tenant data
npm run debug:tenants

# Check tenant isolation specifically
npm run debug:isolation
```

## 🚀 Quick Fix

```bash
cd apps/api
npm run fix:isolation
```

This will:
- Create a "Global" tenant for cross-tenant access
- Assign admin users to the global tenant
- Fix users and leads without proper tenant associations
- Set up proper role-based access control

## 🎯 Understanding Tenant Isolation Levels

### Level 1: Restrictive (Current)
- Users only see leads from their own tenant
- Non-admin users only see their own leads
- Very secure but potentially too limiting

### Level 2: Role-Based (Recommended)
- **Global Admin**: Can see all leads from all tenants
- **Tenant Admin**: Can see all leads from their tenant
- **Regular Users**: Can only see their own leads

### Level 3: Permissive
- Admin users can see all leads regardless of tenant
- Regular users can only see their own leads
- Good for single-tenant or development setups

## 🔧 Manual Configuration

### Option 1: Create Global Admin User

```sql
-- Create global tenant
INSERT INTO tenant (code, name, description, is_active) 
VALUES ('GLOBAL', 'Global Operations', 'Global access for admin users', true)
ON CONFLICT (code) DO NOTHING;

-- Get global tenant ID
SELECT id FROM tenant WHERE code = 'GLOBAL';

-- Assign admin user to global tenant (replace USER_ID and TENANT_ID)
UPDATE "user" SET tenant_id = 'GLOBAL_TENANT_ID' WHERE id = 'ADMIN_USER_ID';
```

### Option 2: Modify Tenant Isolation Logic

Edit `apps/api/src/leads/leadsRouter.ts` and replace the `buildLeadConditions` function:

```typescript
// For more permissive access
const buildLeadConditions = (session, leadId?, includeArchived?) => {
  const conditions = [eq(lead.isDeleted, false)];

  if (leadId) {
    conditions.push(eq(lead.id, leadId));
  }

  if (includeArchived !== undefined) {
    conditions.push(eq(lead.isArchived, includeArchived));
  }

  // Only restrict non-admin users to their own leads
  if (session.user.role !== 'admin') {
    conditions.push(eq(lead.userId, session.user.id));
  }
  
  // Remove tenant restrictions for admin users
  // Admin can see all leads, users see only their own

  return conditions;
};
```

### Option 3: Role-Based Access Control

```typescript
const buildLeadConditions = (session, leadId?, includeArchived?) => {
  const conditions = [eq(lead.isDeleted, false)];

  // ... other conditions ...

  switch (session.user.role) {
    case 'admin':
      // Check if global admin
      if (session.user.tenantId === 'GLOBAL_TENANT_ID') {
        // Global admin - no restrictions
      } else if (session.user.tenantId) {
        // Tenant admin - restrict to their tenant
        conditions.push(eq(lead.tenantId, session.user.tenantId));
      }
      break;
      
    default:
      // Regular users - only their own leads
      conditions.push(eq(lead.userId, session.user.id));
      break;
  }

  return conditions;
};
```

## 🧪 Testing Different Scenarios

### Test 1: Admin User Access
```bash
# Create admin user with global tenant
# Login as admin
# Check if they can see leads from all tenants
```

### Test 2: Regular User Access
```bash
# Login as regular user
# Check if they can see only their own leads
# Verify tenant isolation is working
```

### Test 3: Cross-Tenant Leads
```bash
# Create leads in different tenants
# Test access with different user roles
# Verify proper isolation
```

## 📊 Expected Behavior After Fix

### Global Admin User
- ✅ Can see leads from all tenants
- ✅ Can see all users' leads
- ✅ Has full system access

### Tenant Admin User
- ✅ Can see all leads from their tenant
- ✅ Can see leads created by users in their tenant
- ❌ Cannot see leads from other tenants

### Regular User
- ✅ Can see only their own leads
- ❌ Cannot see other users' leads
- ❌ Cannot see leads from other tenants

## 🔍 Troubleshooting

### Issue: Admin can't see leads from other tenants
**Solution:** Assign admin to global tenant or modify isolation logic

### Issue: Users can't see any leads
**Solution:** Check if users have proper tenant assignments

### Issue: Leads showing "No country"
**Solution:** Ensure leads have proper tenant associations

### Issue: Database errors with tenant queries
**Solution:** Verify tenant table is properly seeded

## 📋 Available Scripts

| Command | Purpose |
|---------|---------|
| `npm run debug:isolation` | Diagnose tenant isolation issues |
| `npm run fix:isolation` | Automatically fix common isolation problems |
| `npm run debug:tenants` | Check overall tenant data state |

## 🎯 Recommendations

1. **For Multi-Tenant SaaS**: Use restrictive isolation with global admin
2. **For Single Organization**: Use role-based isolation
3. **For Development**: Use permissive isolation for easier testing

The fix creates a flexible foundation that can be adjusted based on your specific security and access requirements.