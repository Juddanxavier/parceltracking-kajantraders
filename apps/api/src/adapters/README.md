# Tracking Adapters

Simple adapter pattern for pluggable tracking providers.

## Usage

```typescript
import { TrackingService } from '../services/tracking';

const result = await TrackingService.trackShipment('1234567890');
```

## Switching Providers

Just change the `.env` file:

```bash
# Use Track123
TRACKING_PROVIDER=track123

# Or use Shippo
TRACKING_PROVIDER=shippo
```

The service automatically loads the correct adapter based on your config.

## Creating a New Adapter

1. Create a new file: `apps/api/src/adapters/your-provider-adapter.ts`
2. Implement the `TrackingAdapter` interface:

```typescript
import type { TrackingAdapter, TrackingResponse } from './tracking-adapter';

export class YourProviderAdapter implements TrackingAdapter {
  async track(trackingNumber: string): Promise<TrackingResponse> {
    // Your implementation here
    return {
      success: true,
      carrier: 'fedex',
      status: 'in_transit',
      events: [],
    };
  }
}
```

3. Use it:

```typescript
import { YourProviderAdapter } from '../adapters/your-provider-adapter';

TrackingService.setAdapter(new YourProviderAdapter());
```

## Available Adapters

- **Track123Adapter** - Multi-carrier tracking (default)
- **ShippoAdapter** - Shippo tracking API

## Adapter Methods

Each adapter implements:

- `track(trackingNumber)` - Get tracking information
- `delete(trackingNumber)` - Remove tracking from provider

Example:
```typescript
// Track a shipment
const result = await TrackingService.trackShipment('1234567890');

// Delete tracking from provider
await TrackingService.deleteTracking('1234567890');
```

## Retrack Endpoint

Refresh tracking data for an existing shipment:

```bash
POST /shipments/:id/retrack
```

This will:
1. Fetch fresh tracking data from the provider
2. Update the shipment in the database
3. Send notifications if status changed
4. Return the updated shipment data
