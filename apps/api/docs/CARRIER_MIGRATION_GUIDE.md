# Carrier Migration Guide: Track123 & Shippo Only

## Overview

The system has been updated to support only two tracking providers:
- **Track123** - Multi-carrier tracking API (supports 200+ carriers including FedEx, UPS, USPS, DHL, China Post, and more)
- **Shippo** - Multi-carrier shipping and tracking API

## What Changed

### 1. Database Schema
- Carrier enum updated to only include: `track123` and `shippo`
- Old carriers (fedex, ups, dhl, usps) have been removed

### 2. Environment Variables
Removed:
- `FEDEX_API_KEY`, `FEDEX_API_SECRET`, `FEDEX_API_ENDPOINT`, `FEDEX_WEBHOOK_URL`
- `UPS_API_KEY`, `UPS_API_SECRET`, `UPS_API_ENDPOINT`, `UPS_WEBHOOK_URL`
- `DHL_API_KEY`, `DHL_API_ENDPOINT`, `DHL_WEBHOOK_URL`
- `USPS_API_KEY`, `USPS_API_ENDPOINT`, `USPS_WEBHOOK_URL`

Kept:
- `TRACK123_API_KEY`, `TRACK123_API_ENDPOINT`, `TRACK123_WEBHOOK_URL`
- `SHIPPO_API_KEY`, `SHIPPO_API_ENDPOINT`, `SHIPPO_WEBHOOK_URL`

### 3. Provider Service
Updated to only configure Track123 and Shippo providers.

## Migration Steps

### 1. Run Database Migration
```bash
# Apply the migration to update the carrier enum
psql $DATABASE_URL -f apps/api/migrations/20241111000000_update_carrier_enum.sql
```

This migration will:
- Add `track123` to the carrier enum if it doesn't exist
- Convert all existing shipments using fedex/ups/dhl/usps to use `track123`
- Remove the old carrier values from the enum

### 2. Update Environment Variables
Remove old carrier API keys from your `.env` file and keep only:

```env
# Default Tracking Provider (track123 or shippo)
DEFAULT_TRACKING_PROVIDER=track123

# Track123 Configuration
TRACK123_API_KEY=your_track123_api_key
TRACK123_API_ENDPOINT=https://api.track123.com
TRACK123_WEBHOOK_URL=https://your-domain.com/api/webhooks/track123

# Shippo Configuration (optional - only needed if using Shippo)
SHIPPO_API_KEY=your_shippo_api_key
SHIPPO_API_ENDPOINT=https://api.goshippo.com/v1
SHIPPO_WEBHOOK_URL=https://your-domain.com/api/webhooks/shippo
```

**Note:** You only need to configure the provider you're actually using. If you're using Track123, you don't need Shippo credentials and vice versa.

### 3. Restart Your Application
```bash
# Restart the API server to load new configuration
npm run dev
# or in production
pm2 restart api
```

## How to Switch Between Providers

### Simple Provider Switching via Environment Variable

The system uses a **default provider** that can be easily switched in your `.env` file:

```env
# Set to either 'track123' or 'shippo'
DEFAULT_TRACKING_PROVIDER=track123
```

**To switch from Track123 to Shippo:**
1. Change `DEFAULT_TRACKING_PROVIDER=shippo` in your `.env` file
2. Ensure `SHIPPO_API_KEY` is set
3. Restart your application

**To switch from Shippo to Track123:**
1. Change `DEFAULT_TRACKING_PROVIDER=track123` in your `.env` file
2. Ensure `TRACK123_API_KEY` is set
3. Restart your application

### Track123 Advantage: Auto-Detection

Track123 automatically detects the carrier from the tracking number, so you don't need to specify which carrier (FedEx, UPS, DHL, etc.) - just provide the tracking number and Track123 handles the rest.

### For New Shipments
- The system automatically uses the default provider set in `DEFAULT_TRACKING_PROVIDER`
- No need to specify carrier for Track123 - it auto-detects
- For Shippo, you may need to specify the carrier when creating labels

### Existing Shipments
- All existing shipments have been automatically migrated to use `track123`
- Track123 supports tracking for FedEx, UPS, DHL, USPS, and many more carriers
- No functionality is lost - Track123 will continue tracking these shipments

### Advanced: Per-Shipment Provider Override
If needed, you can still specify a different provider for individual shipments by setting the `carrier` field when creating a shipment. However, for most use cases, using the default provider is recommended.

## Track123 vs Shippo

### Track123
- **Best for**: International shipments, eCommerce, dropshipping
- **Supports**: 200+ carriers including all major US carriers plus China Post, SF Express, YunExpress, 4PX, Yanwen, AliExpress, Amazon, and more
- **Auto-Detection**: Automatically detects the carrier from the tracking number - no need to specify carrier
- **Pricing**: Typically more affordable for high-volume tracking
- **API**: Simple REST API focused on tracking
- **Use Case**: Perfect when you just have tracking numbers and don't know which carrier

### Shippo
- **Best for**: US domestic shipments, label generation
- **Supports**: Major US carriers (FedEx, UPS, USPS, DHL) plus regional carriers
- **Features**: Shipping label generation + tracking (full shipping solution)
- **API**: Comprehensive shipping and tracking API
- **Use Case**: Best when you need to generate shipping labels and track shipments

### Recommendation
- **Use Track123** if you primarily track packages (especially international/eCommerce)
- **Use Shippo** if you need to generate shipping labels in addition to tracking

## Troubleshooting

### Migration Issues
If you encounter issues during migration:

1. **Check existing shipments**:
```sql
SELECT carrier, COUNT(*) 
FROM shipments 
GROUP BY carrier;
```

2. **Manually update if needed**:
```sql
UPDATE shipments 
SET carrier = 'track123' 
WHERE carrier NOT IN ('track123', 'shippo');
```

### API Key Issues
- Ensure your Track123 API key is valid
- Test the API connection: `curl -H "Authorization: Bearer $TRACK123_API_KEY" https://api.track123.com/v1/health`

### Provider Not Active
If a provider shows as inactive:
- Check that the API key environment variable is set
- Restart the application after adding environment variables
- Verify the API key is valid with the provider

## Rollback (If Needed)

If you need to rollback to the old carrier system:

1. Restore the old carrier enum in the database schema
2. Restore the old environment variables
3. Restore the old provider configurations
4. Run a reverse migration to add back the old carrier values

Note: This is not recommended as Track123 provides better coverage than individual carrier APIs.
