# Tracking Provider Setup Guide

## Quick Start

### Option 1: Use Track123 (Recommended for most cases)

Track123 automatically detects carriers from tracking numbers - no need to specify if it's FedEx, UPS, DHL, etc.

**Add to your `.env` file:**
```env
DEFAULT_TRACKING_PROVIDER=track123
TRACK123_API_KEY=your_track123_api_key_here
```

**That's it!** Track123 will automatically:
- Detect the carrier from any tracking number
- Track packages from 200+ carriers worldwide
- Handle FedEx, UPS, USPS, DHL, China Post, and many more

### Option 2: Use Shippo

Shippo is better if you need to generate shipping labels in addition to tracking.

**Add to your `.env` file:**
```env
DEFAULT_TRACKING_PROVIDER=shippo
SHIPPO_API_KEY=your_shippo_api_key_here
```

## Switching Providers

To switch from Track123 to Shippo (or vice versa):

1. Update `DEFAULT_TRACKING_PROVIDER` in your `.env` file
2. Ensure the corresponding API key is set
3. Restart your application

```env
# Switch to Shippo
DEFAULT_TRACKING_PROVIDER=shippo

# Switch to Track123
DEFAULT_TRACKING_PROVIDER=track123
```

## Getting API Keys

### Track123
1. Sign up at [track123.com](https://www.track123.com)
2. Go to API settings
3. Generate an API key
4. Add to your `.env` as `TRACK123_API_KEY`

### Shippo
1. Sign up at [goshippo.com](https://goshippo.com)
2. Go to API settings
3. Generate an API key
4. Add to your `.env` as `SHIPPO_API_KEY`

## Complete Environment Variables

```env
# ============================================
# TRACKING PROVIDER CONFIGURATION
# ============================================

# Which provider to use by default (track123 or shippo)
DEFAULT_TRACKING_PROVIDER=track123

# Track123 API Configuration
TRACK123_API_KEY=your_track123_api_key
TRACK123_API_ENDPOINT=https://api.track123.com
TRACK123_WEBHOOK_URL=https://your-domain.com/api/webhooks/track123

# Shippo API Configuration (only needed if using Shippo)
SHIPPO_API_KEY=your_shippo_api_key
SHIPPO_API_ENDPOINT=https://api.goshippo.com/v1
SHIPPO_WEBHOOK_URL=https://your-domain.com/api/webhooks/shippo
```

## Testing Your Configuration

### Check if provider is active:
```bash
curl http://localhost:8000/api/providers/active
```

### Test tracking a package:
```bash
curl -X POST http://localhost:8000/api/shipments \
  -H "Content-Type: application/json" \
  -d '{
    "trackingNumber": "1Z999AA10123456784"
  }'
```

With Track123, you don't need to specify the carrier - it will automatically detect it's a UPS tracking number.

## Troubleshooting

### Provider shows as inactive
- Check that the API key environment variable is set correctly
- Restart your application after adding/changing environment variables
- Verify the API key is valid by testing it directly with the provider's API

### Tracking not working
- Ensure `DEFAULT_TRACKING_PROVIDER` matches the provider you have configured
- Check that the tracking number format is valid
- For Track123: It supports most tracking number formats automatically
- For Shippo: You may need to specify the carrier explicitly

### Switching providers doesn't work
- Make sure you restarted the application after changing `.env`
- Verify the new provider's API key is set and valid
- Check application logs for any configuration errors

## Best Practices

1. **Use Track123 for tracking-only**: If you just need to track packages, Track123 is simpler and supports more carriers
2. **Use Shippo for full shipping**: If you need to generate labels and track, Shippo provides a complete solution
3. **Keep API keys secure**: Never commit API keys to version control
4. **Use environment-specific keys**: Use different API keys for development, staging, and production
5. **Monitor API usage**: Both providers have rate limits - monitor your usage to avoid hitting limits

## FAQ

**Q: Can I use both providers at the same time?**
A: Yes, but the system will use whichever is set as `DEFAULT_TRACKING_PROVIDER`. You can override this per-shipment if needed.

**Q: Do I need to specify the carrier (FedEx, UPS, etc.) when using Track123?**
A: No! Track123 automatically detects the carrier from the tracking number. This is one of its main advantages.

**Q: What happens to existing shipments when I switch providers?**
A: Existing shipments continue to use their original provider. Only new shipments will use the new default provider.

**Q: Which provider is cheaper?**
A: Pricing varies based on volume and features. Track123 is typically more affordable for high-volume tracking-only use cases. Shippo may be better value if you need label generation.

**Q: Can Track123 track international shipments?**
A: Yes! Track123 supports 200+ carriers worldwide including China Post, SF Express, YunExpress, and many others.
