# Tenant Seeding Guide

## 🌍 Overview

This guide explains how to seed the tenant table with country data for the parcel tracking system. Tenants represent different countries/regions where the service operates.

## 📋 Available Countries

The seeding scripts include the following countries organized by region:

### South Asia
- 🇮🇳 **India** (IN) - Indian market operations
- 🇱🇰 **Sri Lanka** (LK) - Sri Lankan market operations  
- 🇵🇰 **Pakistan** (PK) - Pakistani market operations
- 🇧🇩 **Bangladesh** (BD) - Bangladeshi market operations

### Southeast Asia
- 🇸🇬 **Singapore** (SG) - Singapore market operations
- 🇲🇾 **Malaysia** (MY) - Malaysian market operations
- 🇹🇭 **Thailand** (TH) - Thai market operations
- 🇮🇩 **Indonesia** (ID) - Indonesian market operations
- 🇵🇭 **Philippines** (PH) - Philippine market operations
- 🇻🇳 **Vietnam** (VN) - Vietnamese market operations

### East Asia
- 🇨🇳 **China** (CN) - Chinese market operations
- 🇯🇵 **Japan** (JP) - Japanese market operations
- 🇰🇷 **South Korea** (KR) - South Korean market operations
- 🇭🇰 **Hong Kong** (HK) - Hong Kong market operations

### Middle East
- 🇦🇪 **United Arab Emirates** (AE) - UAE market operations
- 🇸🇦 **Saudi Arabia** (SA) - Saudi Arabian market operations
- 🇶🇦 **Qatar** (QA) - Qatari market operations

### Europe
- 🇬🇧 **United Kingdom** (GB) - UK market operations
- 🇩🇪 **Germany** (DE) - German market operations
- 🇫🇷 **France** (FR) - French market operations
- 🇳🇱 **Netherlands** (NL) - Dutch market operations

### North America
- 🇺🇸 **United States** (US) - US market operations
- 🇨🇦 **Canada** (CA) - Canadian market operations

### Oceania
- 🇦🇺 **Australia** (AU) - Australian market operations
- 🇳🇿 **New Zealand** (NZ) - New Zealand market operations

## 🚀 How to Run Seeding

### Option 1: Using Node.js (Recommended for Production)
```bash
cd apps/api
npm run seed:tenants
```

### Option 2: Using Bun/TypeScript (Development)
```bash
cd apps/api
npm run seed:tenants:ts
```

### Option 3: Direct Execution
```bash
# Using Node.js
cd apps/api
node scripts/seed-tenants.js

# Using Bun
cd apps/api
bun src/test-tenant-setup.ts
```

## 🔧 What the Seeding Does

### 1. **Creates Tenant Records**
- Inserts all country records with proper codes and names
- Uses `ON CONFLICT DO NOTHING` to prevent duplicates
- All tenants are created as active by default

### 2. **Migrates Existing Data** (if needed)
- Updates existing user records that have tenant codes instead of IDs
- Updates existing lead records that have tenant codes instead of IDs
- Ensures data consistency across the system

### 3. **Provides Feedback**
- Shows which tenants were created vs already existed
- Lists all tenants with their IDs and codes
- Confirms successful completion

## 📊 Database Schema

```sql
CREATE TABLE tenant (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(10) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);
```

## 🔍 Verification

After seeding, you can verify the data:

```sql
-- Check all tenants
SELECT code, name, is_active FROM tenant ORDER BY name;

-- Count tenants by region
SELECT 
  CASE 
    WHEN code IN ('IN', 'LK', 'PK', 'BD') THEN 'South Asia'
    WHEN code IN ('SG', 'MY', 'TH', 'ID', 'PH', 'VN') THEN 'Southeast Asia'
    WHEN code IN ('CN', 'JP', 'KR', 'HK') THEN 'East Asia'
    WHEN code IN ('AE', 'SA', 'QA') THEN 'Middle East'
    WHEN code IN ('GB', 'DE', 'FR', 'NL') THEN 'Europe'
    WHEN code IN ('US', 'CA') THEN 'North America'
    WHEN code IN ('AU', 'NZ') THEN 'Oceania'
  END as region,
  COUNT(*) as country_count
FROM tenant 
GROUP BY region 
ORDER BY region;
```

## 🛠️ Customization

### Adding New Countries
1. Edit `apps/api/src/test-tenant-setup.ts` or `apps/api/scripts/seed-tenants.js`
2. Add new tenant objects with:
   - `code`: ISO 3166-1 alpha-2 country code
   - `name`: Country/region name
   - `description`: Brief description
   - `isActive`: Boolean (usually true)

### Deactivating Countries
```sql
UPDATE tenant SET is_active = false WHERE code IN ('XX', 'YY');
```

## 🔒 Environment Requirements

Make sure you have the `DATABASE_URL` environment variable set:

```bash
DATABASE_URL="postgresql://username:password@localhost:5432/database_name"
```

## 📝 Notes

- **Safe to run multiple times**: Uses conflict resolution to prevent duplicates
- **Preserves existing data**: Won't overwrite existing tenant records
- **Handles migrations**: Automatically updates references from codes to IDs
- **Production ready**: Includes proper error handling and logging

The seeding creates a solid foundation for multi-country parcel tracking operations with proper country identification and regional organization.