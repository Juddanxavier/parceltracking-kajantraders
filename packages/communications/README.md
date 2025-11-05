# @workspace/communications

A comprehensive communication package that supports email, SMS, and WhatsApp messaging with multi-tenant provider routing.

## Features

- **Multi-Provider Support**: Resend, ZeptoMail for email; Twilio for SMS and WhatsApp
- **Tenant-Based Routing**: Different providers for different tenants/domains
- **Type Safety**: Full TypeScript support with Zod validation
- **Flexible Configuration**: Environment-based or programmatic configuration
- **Provider Caching**: Efficient provider instance management

## Installation

```bash
pnpm add @workspace/communications
```

## Optional Dependencies

Install the providers you need:

```bash
# For Resend email
pnpm add resend

# For Twilio SMS/WhatsApp
pnpm add twilio

# For ZeptoMail or HTTP requests
pnpm add axios
```

## Quick Start

```typescript
import { CommunicationManager, createConfigFromEnv } from '@workspace/communications';

// Create configuration from environment variables
const configs = createConfigFromEnv(process.env);

// Initialize the manager
const comms = new CommunicationManager(configs);

// Send email
await comms.sendEmail({
  to: 'user@example.com',
  from: 'noreply@yourdomain.com',
  subject: 'Welcome!',
  html: '<h1>Welcome to our service!</h1>',
}, 'tenant-1');

// Send SMS
await comms.sendSMS({
  to: '+1234567890',
  from: '+0987654321',
  body: 'Your verification code is 123456',
}, 'tenant-1');

// Send WhatsApp
await comms.sendWhatsApp({
  to: '+1234567890',
  from: '+0987654321',
  body: 'Hello from WhatsApp!',
}, 'tenant-1');
```

## Configuration

### Environment Variables

```env
# Tenant 1
TENANT_1_ID=tenant-1
TENANT_1_DOMAIN=domain1.com
TENANT_1_EMAIL_PROVIDER=resend
TENANT_1_EMAIL_API_KEY=re_xxx
TENANT_1_TWILIO_ACCOUNT_SID=ACxxx
TENANT_1_TWILIO_AUTH_TOKEN=xxx
TENANT_1_TWILIO_PHONE_NUMBER=+1234567890
TENANT_1_TWILIO_WHATSAPP_NUMBER=+1234567890

# Tenant 2
TENANT_2_ID=tenant-2
TENANT_2_DOMAIN=domain2.com
TENANT_2_EMAIL_PROVIDER=zeptomail
TENANT_2_EMAIL_API_KEY=zm_xxx
TENANT_2_TWILIO_ACCOUNT_SID=ACyyy
TENANT_2_TWILIO_AUTH_TOKEN=yyy
TENANT_2_TWILIO_PHONE_NUMBER=+0987654321
TENANT_2_TWILIO_WHATSAPP_NUMBER=+0987654321
```

### Programmatic Configuration

```typescript
import { CommunicationManager } from '@workspace/communications';

const manager = new CommunicationManager([
  {
    tenantId: 'tenant-1',
    domain: 'domain1.com',
    email: {
      type: 'resend',
      apiKey: 'your-resend-key',
      domain: 'domain1.com',
    },
    sms: {
      type: 'twilio',
      accountSid: 'your-twilio-sid',
      authToken: 'your-twilio-token',
      fromNumber: '+1234567890',
    },
    whatsapp: {
      type: 'twilio',
      accountSid: 'your-twilio-sid',
      authToken: 'your-twilio-token',
      fromNumber: '+1234567890',
    },
  },
]);
```

## Usage Examples

### Sending by Domain

```typescript
// Send email using domain routing
await comms.sendEmail({
  to: 'user@example.com',
  from: 'noreply@domain1.com',
  subject: 'Hello',
  text: 'Hello world!',
}, undefined, 'domain1.com');
```

### With Attachments

```typescript
await comms.sendEmail({
  to: 'user@example.com',
  from: 'noreply@domain1.com',
  subject: 'Invoice',
  html: '<p>Please find your invoice attached.</p>',
  attachments: [{
    filename: 'invoice.pdf',
    content: base64Content,
    contentType: 'application/pdf',
  }],
}, 'tenant-1');
```

### WhatsApp with Media

```typescript
await comms.sendWhatsApp({
  to: '+1234567890',
  from: '+0987654321',
  body: 'Check out this image!',
  mediaUrl: 'https://example.com/image.jpg',
}, 'tenant-1');
```

## API Reference

### CommunicationManager

- `sendEmail(message, tenantId?, domain?)`: Send email message
- `sendSMS(message, tenantId?, domain?)`: Send SMS message
- `sendWhatsApp(message, tenantId?, domain?)`: Send WhatsApp message
- `getTenantDomains()`: Get all configured domains
- `getTenantIds()`: Get all configured tenant IDs
- `hasTenant(tenantId)`: Check if tenant exists
- `hasDomain(domain)`: Check if domain exists

### Message Types

All message types are validated with Zod schemas:

- `EmailMessage`: to, from, subject, html?, text?, attachments?
- `SMSMessage`: to, from, body
- `WhatsAppMessage`: to, from, body, mediaUrl?

### Response Type

```typescript
interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}
```

## Supported Providers

### Email
- **Resend**: Modern email API
- **ZeptoMail**: Zoho's email service

### SMS & WhatsApp
- **Twilio**: Industry-standard communication platform

## Error Handling

All methods return a `SendResult` object with success status and error details:

```typescript
const result = await comms.sendEmail(message, 'tenant-1');

if (!result.success) {
  console.error('Failed to send email:', result.error);
} else {
  console.log('Email sent with ID:', result.messageId);
}
```