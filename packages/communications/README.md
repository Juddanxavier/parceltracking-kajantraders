# 📧 Communications Package

> Multi-provider communication system for parcel tracking with tenant-based routing

## 🚀 Features

- **📨 Email Providers**: Resend, ZeptoMail
- **📱 SMS & WhatsApp**: Twilio integration
- **🏢 Multi-Tenant**: Different providers per domain/tenant
- **🔒 Type Safe**: Full TypeScript with Zod validation
- **⚡ Performance**: Provider caching and error handling
- **🔧 Flexible**: Environment or programmatic configuration

## 📦 Installation

```bash
bun add @workspace/communications

# Install providers you need
bun add resend twilio axios
```

## ⚡ Quick Start

```typescript
import { CommunicationManager, createConfigFromEnv } from '@workspace/communications';

// Auto-configure from environment
const manager = new CommunicationManager(createConfigFromEnv(process.env));

// Send notifications
await manager.sendEmail({
  to: 'customer@example.com',
  from: 'noreply@yourcompany.com',
  subject: 'Package Delivered!',
  html: '<h1>Your package has arrived! 📦</h1>',
}, 'main-tenant');
```

## 🔧 Configuration

Add to your `.env`:

```env
# Main Domain
TENANT_1_ID=main-tenant
TENANT_1_DOMAIN=yourcompany.com
TENANT_1_EMAIL_PROVIDER=resend
TENANT_1_EMAIL_API_KEY=re_your_key_here
TENANT_1_TWILIO_ACCOUNT_SID=ACyour_sid
TENANT_1_TWILIO_AUTH_TOKEN=your_token
TENANT_1_TWILIO_PHONE_NUMBER=+1234567890

# Partner Domain
TENANT_2_ID=partner-tenant
TENANT_2_DOMAIN=partner.com
TENANT_2_EMAIL_PROVIDER=zeptomail
TENANT_2_EMAIL_API_KEY=zm_partner_key
TENANT_2_TWILIO_ACCOUNT_SID=ACpartner_sid
TENANT_2_TWILIO_AUTH_TOKEN=partner_token
TENANT_2_TWILIO_PHONE_NUMBER=+0987654321
```

## 📋 Usage Examples

### Shipment Notifications

```typescript
import { CommunicationsService } from '../services/communications';

// Automatic multi-channel notification
const result = await CommunicationsService.sendShipmentNotification({
  customerEmail: 'john@example.com',
  customerPhone: '+1234567890',
  customerName: 'John Doe',
  trackingNumber: 'TRK123456789',
  status: 'Out for Delivery',
  tenantId: 'main-tenant',
});

console.log('Email sent:', result.email.success);
console.log('SMS sent:', result.sms?.success);
```

### Welcome Messages

```typescript
await CommunicationsService.sendWelcomeEmail({
  customerEmail: 'newuser@example.com',
  customerName: 'New User',
  domain: 'yourcompany.com',
});
```

### Delivery Alerts

```typescript
await CommunicationsService.sendDeliveryAlert({
  customerEmail: 'customer@example.com',
  customerPhone: '+1234567890',
  customerName: 'Customer Name',
  trackingNumber: 'TRK123456789',
  deliveryAddress: '123 Main St, City, State',
  tenantId: 'main-tenant',
});
```

## 🌐 API Endpoints

Ready-to-use REST endpoints:

```bash
# Send shipment notification
POST /communications/send-shipment-notification
{
  "customerEmail": "customer@example.com",
  "customerName": "John Doe",
  "trackingNumber": "TRK123456789",
  "status": "Delivered"
}

# Health check
GET /communications/health
```

## 🏗️ Architecture

### Provider Factory
Automatically creates the right provider based on configuration:

```typescript
// Email providers
const emailProvider = ProviderFactory.createEmailProvider({
  type: 'resend',
  apiKey: 'your-key',
});

// SMS/WhatsApp providers
const smsProvider = ProviderFactory.createSMSProvider({
  type: 'twilio',
  accountSid: 'your-sid',
  authToken: 'your-token',
  fromNumber: '+1234567890',
});
```

### Tenant Routing
Messages are automatically routed to the correct provider:

```typescript
// Route by tenant ID
await manager.sendEmail(message, 'tenant-1');

// Route by domain
await manager.sendEmail(message, undefined, 'yourcompany.com');

// Auto-route (first available)
await manager.sendEmail(message);
```

## 📊 Response Handling

All methods return consistent results:

```typescript
interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

const result = await manager.sendEmail(message);
if (result.success) {
  console.log(`✅ Email sent: ${result.messageId}`);
} else {
  console.error(`❌ Failed: ${result.error}`);
}
```

## 🔌 Supported Providers

| Provider | Type | Features |
|----------|------|----------|
| **Resend** | Email | HTML/Text, Attachments, Analytics |
| **ZeptoMail** | Email | High Deliverability, Templates |
| **Twilio** | SMS/WhatsApp | Global Reach, Media Messages |

## 🛠️ Advanced Usage

### Custom Provider Configuration

```typescript
const manager = new CommunicationManager([
  {
    tenantId: 'custom-tenant',
    domain: 'custom.com',
    email: { type: 'resend', apiKey: 'key', domain: 'custom.com' },
    sms: { type: 'twilio', accountSid: 'sid', authToken: 'token', fromNumber: '+1234567890' },
    whatsapp: { type: 'twilio', accountSid: 'sid', authToken: 'token', fromNumber: '+1234567890' },
  },
]);
```

### Error Handling & Retries

```typescript
async function sendWithRetry(message: EmailMessage, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    const result = await manager.sendEmail(message);
    if (result.success) return result;
    
    console.log(`Attempt ${i + 1} failed: ${result.error}`);
    await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, i)));
  }
  throw new Error('Max retries exceeded');
}
```

## 🧪 Testing

```typescript
// Mock for testing
const testManager = new CommunicationManager([
  {
    tenantId: 'test',
    domain: 'test.com',
    email: { type: 'resend', apiKey: 'test-key' },
    sms: { type: 'twilio', accountSid: 'test', authToken: 'test', fromNumber: '+1234567890' },
    whatsapp: { type: 'twilio', accountSid: 'test', authToken: 'test', fromNumber: '+1234567890' },
  },
]);
```

## 📚 More Resources

- [Usage Examples](./USAGE_EXAMPLES.md) - Detailed integration examples
- [API Integration](./examples/api-integration.ts) - Complete API setup
- [Provider Docs](./src/providers/) - Provider-specific documentation

## 🤝 Contributing

1. Add new providers in `src/providers/`
2. Update the factory in `src/factory.ts`
3. Add tests and documentation
4. Submit a PR

---

**Built for modern parcel tracking systems** 📦✨