# Tracking Architecture - Clarified

## Key Concepts

### Tracking Providers vs Carriers

It's important to understand the distinction:

- **Tracking Providers** (Track123, Shippo): Third-party API services that provide tracking functionality
- **Carriers** (FedEx, UPS, DHL, USPS, China Post, etc.): Actual shipping companies that transport packages

### How It Works

```
User enters tracking number
         ↓
System uses configured Tracking Provider (from .env)
         ↓
Track123 → Auto-detects carrier (FedEx, UPS, etc.)
   OR
Shippo → May require carrier specification
         ↓
Tracking data retrieved and displayed
```

## Database Schema

### Fields

1. **`tracking_provider`** (TEXT, NOT NULL, default: 'track123')
   - Which API service to use: `'track123'` or `'shippo'`
   - Set automatically based on `DEFAULT_TRACKING_PROVIDER` in `.env`
   - Users never select this - it's a system configuration

2. **`carrier`** (ENUM, NULLABLE)
   - The actual shipping carrier: `'fedex'`, `'ups'`, `'dhl'`, `'usps'`, `'china_post'`, etc.
   - For Track123: Initially NULL, auto-populated when detected
   - For Shippo: May be specified when creating shipment
   - This is what users see in the UI

3. **`tracking_number`** (TEXT, NOT NULL)
   - The actual tracking number from the carrier
   - Users always provide this

## User Experience

### Creating a Shipment

**What users provide:**
- Tracking number (required)
- Assigned user (optional)

**What users DON'T provide:**
- Tracking provider (configured in `.env`)
- Carrier (auto-detected by Track123)

### Example Flow

1. User enters tracking number: `1Z999AA10123456784`
2. System uses Track123 (from `.env` configuration)
3. Track123 detects it's a UPS tracking number
4. Carrier field is populated with `'ups'`
5. User sees "UPS" badge in the UI

## Configuration

### Environment Variables

```env
# Which tracking API to use (track123 or shippo)
DEFAULT_TRACKING_PROVIDER=track123

# Track123 API credentials
TRACK123_API_KEY=your_api_key
TRACK123_API_ENDPOINT=https://api.track123.com
TRACK123_WEBHOOK_URL=https://your-domain.com/api/webhooks/track123
```

### Switching Providers

To switch from Track123 to Shippo:

1. Update `.env`:
   ```env
   DEFAULT_TRACKING_PROVIDER=shippo
   SHIPPO_API_KEY=your_shippo_key
   ```

2. Restart application

3. New shipments will use Shippo
4. Existing shipments continue using their original provider

## API Provider Comparison

### Track123

**Advantages:**
- Auto-detects carrier from tracking number
- Supports 200+ carriers worldwide
- Great for international/eCommerce
- Simpler user experience (just enter tracking number)

**Best for:**
- Tracking-only use cases
- International shipments
- eCommerce/dropshipping
- When you don't know the carrier

### Shippo

**Advantages:**
- Full shipping solution (labels + tracking)
- Good for US domestic carriers
- Integrated label generation

**Best for:**
- Creating shipping labels
- US domestic shipments
- When you need full shipping workflow

## UI Display

### Carrier Badges

The UI shows the actual carrier (FedEx, UPS, etc.), not the tracking provider:

- **FedEx**: Purple badge
- **UPS**: Amber badge
- **USPS**: Blue badge
- **DHL**: Red badge
- **China Post**: Green badge
- **Other**: Gray badge

### Tracking Links

All tracking links use the configured provider's tracking page, which works for all carriers that provider supports.

## Migration Notes

### From Old System

The old system incorrectly stored tracking providers (track123/shippo) in the `carrier` field. The new system:

1. Adds `tracking_provider` field for API service
2. Uses `carrier` field for actual shipping carrier
3. Makes `carrier` nullable (Track123 auto-detects it)

### Migration Steps

1. Run migration: `20241111000000_update_carrier_enum.sql`
2. Adds `tracking_provider` column (defaults to 'track123')
3. Makes `carrier` column nullable
4. Adds new carrier enum values (china_post, sf_express, etc.)

## Code Examples

### Creating a Shipment

```typescript
// User only provides tracking number
const shipment = await createShipment({
  trackingNumber: '1Z999AA10123456784',
  assignedTo: userId,
  // tracking_provider is set automatically from env.DEFAULT_TRACKING_PROVIDER
  // carrier will be auto-detected by Track123
});
```

### Checking Provider Configuration

```typescript
import { ProvidersService } from './services/providers';

// Get current provider
const provider = ProvidersService.getDefaultProvider(); // 'track123' or 'shippo'

// Check if provider auto-detects carriers
const autoDetects = ProvidersService.doesProviderAutoDetectCarrier(); // true for Track123
```

## Best Practices

1. **Use Track123 for simplicity**: Auto-detection means less user input
2. **Configure once in .env**: Don't make users choose providers
3. **Display actual carriers**: Show "FedEx", "UPS", not "Track123"
4. **Let Track123 detect**: Don't ask users to specify carrier
5. **Keep it simple**: Just tracking number + optional assignment

## Troubleshooting

### Carrier shows as NULL

- Normal for Track123 initially
- Will be populated when Track123 detects it
- Check Track123 API response for carrier info

### Wrong carrier detected

- Track123 detection is usually accurate
- May need to manually correct in rare cases
- Consider if tracking number format is unusual

### Provider not working

- Check `DEFAULT_TRACKING_PROVIDER` in `.env`
- Verify API key is set and valid
- Check provider is active: `ProvidersService.isProviderActive(provider)`
