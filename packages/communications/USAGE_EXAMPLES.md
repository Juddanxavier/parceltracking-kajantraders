# Communications Package Usage Examples

## Quick Setup

1. **Install dependencies** (optional, only install what you need):
```bash
bun add resend twilio axios
```

2. **Configure environment variables** in your `.env`:
```env
# Tenant 1 (Main domain)
TENANT_1_ID=main-tenant
TENANT_1_DOMAIN=yourcompany.com
TENANT_1_EMAIL_PROVIDER=resend
TENANT_1_EMAIL_API_KEY=re_your_resend_key
TENANT_1_TWILIO_ACCOUNT_SID=ACyour_twilio_sid
TENANT_1_TWILIO_AUTH_TOKEN=your_twilio_token
TENANT_1_TWILIO_PHONE_NUMBER=+1234567890
TENANT_1_TWILIO_WHATSAPP_NUMBER=+1234567890

# Tenant 2 (Partner domain)
TENANT_2_ID=partner-tenant
TENANT_2_DOMAIN=partner.com
TENANT_2_EMAIL_PROVIDER=zeptomail
TENANT_2_EMAIL_API_KEY=zm_your_zeptomail_key
TENANT_2_TWILIO_ACCOUNT_SID=ACpartner_twilio_sid
TENANT_2_TWILIO_AUTH_TOKEN=partner_twilio_token
TENANT_2_TWILIO_PHONE_NUMBER=+0987654321
TENANT_2_TWILIO_WHATSAPP_NUMBER=+0987654321
```

## Basic Usage

### 1. Direct Manager Usage
```typescript
import { CommunicationManager, createConfigFromEnv } from '@workspace/communications';

// Initialize
const manager = new CommunicationManager(createConfigFromEnv(process.env));

// Send email
const emailResult = await manager.sendEmail({
  to: 'customer@example.com',
  from: 'noreply@yourcompany.com',
  subject: 'Your Order Update',
  html: '<h1>Order shipped!</h1>',
  text: 'Your order has been shipped.',
}, 'main-tenant');

// Send SMS
const smsResult = await manager.sendSMS({
  to: '+1234567890',
  from: '+0987654321',
  body: 'Your package is on the way!',
}, 'main-tenant');
```

### 2. Using the Service Layer (Recommended)
```typescript
import { CommunicationsService } from '../services/communications';

// Send shipment notification
const result = await CommunicationsService.sendShipmentNotification({
  customerEmail: 'customer@example.com',
  customerPhone: '+1234567890',
  customerName: 'John Doe',
  trackingNumber: 'TRK123456789',
  status: 'In Transit',
  tenantId: 'main-tenant',
});

// Send welcome email
const welcomeResult = await CommunicationsService.sendWelcomeEmail({
  customerEmail: 'newcustomer@example.com',
  customerName: 'Jane Smith',
  domain: 'yourcompany.com',
});
```

### 3. API Endpoints
The package includes ready-to-use API endpoints:

```bash
# Send shipment notification
POST /communications/send-shipment-notification
{
  "customerEmail": "customer@example.com",
  "customerPhone": "+1234567890",
  "customerName": "John Doe",
  "trackingNumber": "TRK123456789",
  "status": "Delivered",
  "tenantId": "main-tenant"
}

# Send welcome email
POST /communications/send-welcome-email
{
  "customerEmail": "newcustomer@example.com",
  "customerName": "Jane Smith",
  "domain": "yourcompany.com"
}

# Check health
GET /communications/health
```

## Integration Examples

### 1. Shipment Status Updates
```typescript
// In your shipment update handler
import { ShipmentNotificationService } from '../services/shipment-notifications';

async function updateShipmentStatus(trackingNumber: string, newStatus: string) {
  // Update database
  const shipment = await updateShipmentInDB(trackingNumber, newStatus);
  
  // Get customer info
  const customer = await getCustomerInfo(shipment.customerId);
  
  // Send notification
  await ShipmentNotificationService.notifyStatusChange(
    shipment,
    {
      email: customer.email,
      phone: customer.phone,
      name: customer.name,
    },
    'yourcompany.com'
  );
}
```

### 2. User Registration
```typescript
// In your user registration handler
async function registerUser(userData: any) {
  // Create user
  const user = await createUser(userData);
  
  // Send welcome email
  await CommunicationsService.sendWelcomeEmail({
    customerEmail: user.email,
    customerName: user.name,
    tenantId: user.tenantId,
  });
  
  return user;
}
```

### 3. Password Reset
```typescript
// In your password reset handler
async function requestPasswordReset(email: string) {
  const user = await findUserByEmail(email);
  const resetToken = generateResetToken();
  
  await CommunicationsService.sendPasswordResetEmail({
    customerEmail: user.email,
    customerName: user.name,
    resetToken,
    tenantId: user.tenantId,
  });
}
```

## Multi-Tenant Routing

The package automatically routes messages based on:

1. **Tenant ID**: Direct tenant specification
2. **Domain**: Automatic tenant lookup by domain
3. **Fallback**: Uses first available tenant if none specified

```typescript
// Route by tenant ID
await manager.sendEmail(message, 'tenant-1');

// Route by domain
await manager.sendEmail(message, undefined, 'yourcompany.com');

// Auto-route (uses first available tenant)
await manager.sendEmail(message);
```

## Error Handling

All methods return a `SendResult` object:

```typescript
interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

const result = await manager.sendEmail(message, 'tenant-1');

if (!result.success) {
  console.error('Email failed:', result.error);
  // Handle error (retry, log, notify admin, etc.)
} else {
  console.log('Email sent with ID:', result.messageId);
}
```

## Provider-Specific Features

### Resend
- Supports HTML and text content
- File attachments
- Automatic bounce handling

### ZeptoMail
- High deliverability
- Advanced analytics
- Template support

### Twilio SMS/WhatsApp
- Global reach
- Delivery receipts
- Media messages (WhatsApp)

## Testing

```typescript
// Test configuration
const testManager = new CommunicationManager([
  {
    tenantId: 'test-tenant',
    domain: 'test.com',
    email: { type: 'resend', apiKey: 'test-key' },
    sms: { type: 'twilio', accountSid: 'test-sid', authToken: 'test-token', fromNumber: '+1234567890' },
    whatsapp: { type: 'twilio', accountSid: 'test-sid', authToken: 'test-token', fromNumber: '+1234567890' },
  },
]);

// Test email
const result = await testManager.sendEmail({
  to: 'test@example.com',
  from: 'test@test.com',
  subject: 'Test Email',
  text: 'This is a test',
}, 'test-tenant');

console.log('Test result:', result);
```

## Best Practices

1. **Use the service layer** instead of direct manager calls
2. **Handle errors gracefully** - communication failures shouldn't break your app
3. **Log all communications** for debugging and compliance
4. **Use templates** for consistent messaging
5. **Respect rate limits** of your providers
6. **Test with real providers** in staging environment
7. **Monitor delivery rates** and adjust providers as needed

## Troubleshooting

### Common Issues

1. **"Provider not configured"**
   - Check environment variables
   - Verify API keys are correct
   - Ensure tenant configuration is loaded

2. **"Unable to determine tenant"**
   - Provide either `tenantId` or `domain` parameter
   - Check domain mapping in configuration

3. **"Dynamic import failed"**
   - Install the required provider package (`resend`, `twilio`, `axios`)
   - Check package.json dependencies

4. **Rate limiting**
   - Implement retry logic with exponential backoff
   - Consider queuing messages for high volume

### Debug Mode

Enable debug logging:
```typescript
import { logger } from '../utils/logger';

// The service automatically logs all communication attempts
// Check your logs for detailed information
```