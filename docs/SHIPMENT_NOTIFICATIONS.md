# Shipment Notification System

## Overview

Multi-channel notification system for critical shipment status changes (Email, SMS, WhatsApp) triggered on delivery, out for delivery, and failed delivery events.

## Notification Architecture

### Trigger Points
We'll send notifications for these specific status changes:
- **"delivered"** - Package successfully delivered
- **"out_for_delivery"** - Package is on the delivery truck
- **"exception"** - Delivery failed/problem occurred

### Data Requirements

**Customer Contact Information:**
```typescript
// Add to shipments schema
{
  customerName: string,
  customerEmail?: string,
  customerPhone?: string,
  customerWhatsApp?: string,
  notificationPreferences: {
    email: boolean,
    sms: boolean,
    whatsapp: boolean
  }
}
```

**Notification Templates:**
```typescript
// Template system for each channel
{
  delivered: {
    email: { subject: "📦 Package Delivered!", template: "delivered-email.html" },
    sms: { message: "Your package has been delivered! Track: {whitelabelUrl}" },
    whatsapp: { template: "delivered_notification", params: [...] }
  },
  out_for_delivery: {
    email: { subject: "🚚 Out for Delivery", template: "out-for-delivery-email.html" },
    sms: { message: "Your package is out for delivery today! Track: {whitelabelUrl}" },
    whatsapp: { template: "out_for_delivery", params: [...] }
  },
  exception: {
    email: { subject: "⚠️ Delivery Issue", template: "exception-email.html" },
    sms: { message: "Delivery issue with your package. Check details: {whitelabelUrl}" },
    whatsapp: { template: "delivery_exception", params: [...] }
  }
}
```

## Service Providers & Integration

### 1. Email Service
**Options:**
- **Resend** (recommended) - Developer-friendly, good deliverability
- **SendGrid** - Enterprise-grade, advanced features
- **AWS SES** - Cost-effective, reliable
- **Mailgun** - Good for transactional emails

**Implementation:**
```typescript
class EmailService {
  async sendDeliveryNotification(shipment, status, customerEmail) {
    const template = getTemplate('email', status);
    const variables = {
      customerName: shipment.customerName,
      trackingNumber: shipment.trackingNumber,
      whitelabelUrl: `https://track.yoursite.com/${shipment.whitelabelCode}`,
      deliveryAddress: shipment.destinationAddress,
      carrierName: shipment.carrier.toUpperCase()
    };
    
    await resend.emails.send({
      from: 'notifications@yourcompany.com',
      to: customerEmail,
      subject: template.subject,
      html: renderTemplate(template.template, variables)
    });
  }
}
```

### 2. SMS Service
**Options:**
- **Twilio** - Most popular, reliable, global coverage
- **AWS SNS** - Cost-effective, integrates with AWS
- **Vonage (Nexmo)** - Good international coverage
- **MessageBird** - European-focused, good rates

**Implementation:**
```typescript
class SMSService {
  async sendDeliveryNotification(shipment, status, customerPhone) {
    const template = getTemplate('sms', status);
    const message = template.message.replace('{whitelabelUrl}', 
      `https://track.yoursite.com/${shipment.whitelabelCode}`);
    
    await twilio.messages.create({
      body: message,
      from: '+1234567890', // Your Twilio number
      to: customerPhone
    });
  }
}
```

### 3. WhatsApp Service
**Options:**
- **Twilio WhatsApp API** - Easy integration, pre-approved templates
- **Meta WhatsApp Business API** - Direct integration, more control
- **360Dialog** - WhatsApp Business Solution Provider
- **MessageBird WhatsApp** - Alternative BSP

**Implementation:**
```typescript
class WhatsAppService {
  async sendDeliveryNotification(shipment, status, customerWhatsApp) {
    const template = getTemplate('whatsapp', status);
    
    await twilio.messages.create({
      from: 'whatsapp:+1234567890', // Your WhatsApp Business number
      to: `whatsapp:${customerWhatsApp}`,
      contentSid: template.contentSid, // Pre-approved template ID
      contentVariables: JSON.stringify({
        '1': shipment.customerName,
        '2': shipment.trackingNumber,
        '3': `https://track.yoursite.com/${shipment.whitelabelCode}`
      })
    });
  }
}
```

## Notification Service Architecture

### 1. Unified Notification Service
```typescript
class NotificationService {
  private emailService = new EmailService();
  private smsService = new SMSService();
  private whatsappService = new WhatsAppService();
  
  async sendShipmentNotification(shipment, newStatus, oldStatus) {
    // Only send for critical status changes
    const criticalStatuses = ['delivered', 'out_for_delivery', 'exception'];
    if (!criticalStatuses.includes(newStatus)) return;
    
    // Don't send duplicate notifications
    if (newStatus === oldStatus) return;
    
    const customer = shipment.customerInfo;
    const preferences = customer.notificationPreferences;
    
    const notifications = [];
    
    // Queue notifications based on preferences
    if (preferences.email && customer.email) {
      notifications.push(this.emailService.sendDeliveryNotification(shipment, newStatus, customer.email));
    }
    
    if (preferences.sms && customer.phone) {
      notifications.push(this.smsService.sendDeliveryNotification(shipment, newStatus, customer.phone));
    }
    
    if (preferences.whatsapp && customer.whatsapp) {
      notifications.push(this.whatsappService.sendDeliveryNotification(shipment, newStatus, customer.whatsapp));
    }
    
    // Send all notifications in parallel
    await Promise.allSettled(notifications);
  }
}
```

### 2. Integration Points

**Webhook Handler:**
```typescript
// In webhook endpoint
if (newStatus !== currentShipment.status) {
  await notificationService.sendShipmentNotification(
    currentShipment, 
    newStatus, 
    currentShipment.status
  );
}
```

**Manual Status Update:**
```typescript
// In manual tracking update endpoint
if (trackingData.status !== currentShipment.status) {
  await notificationService.sendShipmentNotification(
    currentShipment,
    trackingData.status,
    currentShipment.status
  );
}
```

## Database Schema Additions

### Customer Information
```sql
-- Add to shipments table
ALTER TABLE shipments ADD COLUMN customer_name TEXT;
ALTER TABLE shipments ADD COLUMN customer_email TEXT;
ALTER TABLE shipments ADD COLUMN customer_phone TEXT;
ALTER TABLE shipments ADD COLUMN customer_whatsapp TEXT;
ALTER TABLE shipments ADD COLUMN notification_preferences JSON;
```

### Notification Log
```sql
-- Track sent notifications
CREATE TABLE notification_log (
  id TEXT PRIMARY KEY,
  shipment_id TEXT REFERENCES shipments(id),
  channel TEXT, -- 'email', 'sms', 'whatsapp'
  status TEXT, -- 'delivered', 'out_for_delivery', 'exception'
  recipient TEXT, -- email/phone number
  sent_at TIMESTAMP,
  success BOOLEAN,
  error_message TEXT,
  provider_id TEXT -- external provider message ID
);
```

## Environment Configuration

```bash
# Email Service (Resend)
RESEND_API_KEY=your_resend_key
NOTIFICATION_FROM_EMAIL=notifications@yourcompany.com

# SMS Service (Twilio)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# WhatsApp Service (Twilio)
TWILIO_WHATSAPP_NUMBER=whatsapp:+1234567890

# Notification Settings
NOTIFICATIONS_ENABLED=true
NOTIFICATION_BASE_URL=https://track.yoursite.com
```

## Template Management

### Email Templates (HTML)
- Responsive design for mobile/desktop
- Include tracking link, delivery address, estimated time
- Brand colors and logo
- Unsubscribe link

### SMS Templates (160 chars max)
- Concise, actionable messages
- Always include tracking link
- Clear call-to-action

### WhatsApp Templates
- Pre-approved by Meta
- Structured format with variables
- Rich media support (images, buttons)
- Interactive elements

## Error Handling & Reliability

### Retry Logic
```typescript
class NotificationQueue {
  async processNotification(notification) {
    const maxRetries = 3;
    let attempt = 0;
    
    while (attempt < maxRetries) {
      try {
        await this.sendNotification(notification);
        break;
      } catch (error) {
        attempt++;
        if (attempt === maxRetries) {
          await this.logFailedNotification(notification, error);
        } else {
          await this.delay(Math.pow(2, attempt) * 1000); // Exponential backoff
        }
      }
    }
  }
}
```

### Fallback Strategy
1. Primary: All three channels
2. Fallback: Email + SMS only
3. Last resort: Email only
4. Log all failures for manual follow-up

This architecture provides a robust, scalable notification system that can handle high volumes while maintaining reliability and customer preferences.