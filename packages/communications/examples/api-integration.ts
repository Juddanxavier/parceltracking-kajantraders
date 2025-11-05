/** @format */

// Example: How to integrate the communications package into your API

import {
  CommunicationManager,
  createConfigFromEnv,
} from '@workspace/communications';

// Initialize the communication manager (typically in your app startup)
const communicationManager = new CommunicationManager(
  createConfigFromEnv(process.env)
);

// Example: Shipment notification service
export class ShipmentNotificationService {
  constructor(private comms: CommunicationManager) {}

  async notifyShipmentUpdate(
    shipment: { id: string; status: string; trackingNumber: string },
    customer: { email: string; phone: string; name: string },
    tenantId: string
  ) {
    const results = [];

    // Send email notification
    const emailResult = await this.comms.sendEmail(
      {
        to: customer.email,
        from: 'noreply@yourcompany.com',
        subject: `Shipment Update - ${shipment.trackingNumber}`,
        html: `
        <h2>Shipment Update</h2>
        <p>Hello ${customer.name},</p>
        <p>Your shipment <strong>${shipment.trackingNumber}</strong> status has been updated to: <strong>${shipment.status}</strong></p>
        <p>Track your shipment: <a href="https://yourcompany.com/track/${shipment.trackingNumber}">Click here</a></p>
      `,
        text: `Hello ${customer.name}, your shipment ${shipment.trackingNumber} status: ${shipment.status}. Track at: https://yourcompany.com/track/${shipment.trackingNumber}`,
      },
      tenantId
    );

    results.push({ type: 'email', result: emailResult });

    // Send SMS notification
    const smsResult = await this.comms.sendSMS(
      {
        to: customer.phone,
        from: '+1234567890', // This will be overridden by tenant config
        body: `Shipment ${shipment.trackingNumber} status: ${shipment.status}. Track: https://yourcompany.com/track/${shipment.trackingNumber}`,
      },
      tenantId
    );

    results.push({ type: 'sms', result: smsResult });

    return results;
  }

  async sendWelcomeMessage(
    customer: { email: string; phone: string; name: string },
    tenantId: string
  ) {
    // Send welcome email
    const emailResult = await this.comms.sendEmail(
      {
        to: customer.email,
        from: 'welcome@yourcompany.com',
        subject: 'Welcome to Our Service!',
        html: `
        <h1>Welcome ${customer.name}!</h1>
        <p>Thank you for joining our service. We're excited to help you track your shipments.</p>
        <p>Get started by visiting your dashboard: <a href="https://yourcompany.com/dashboard">Dashboard</a></p>
      `,
      },
      tenantId
    );

    // Send welcome SMS
    const smsResult = await this.comms.sendSMS(
      {
        to: customer.phone,
        from: '+1234567890',
        body: `Welcome ${customer.name}! Thanks for joining our service. Visit https://yourcompany.com/dashboard to get started.`,
      },
      tenantId
    );

    return { email: emailResult, sms: smsResult };
  }
}

// Example: Using in an Elysia route
export function createNotificationRoutes(app: any) {
  const notificationService = new ShipmentNotificationService(
    communicationManager
  );

  app.post('/api/notifications/shipment-update', async ({ body }: any) => {
    const { shipmentId, customerId, tenantId } = body;

    // Fetch shipment and customer data (pseudo code)
    const shipment = await getShipment(shipmentId);
    const customer = await getCustomer(customerId);

    const results = await notificationService.notifyShipmentUpdate(
      shipment,
      customer,
      tenantId
    );

    return { success: true, results };
  });

  app.post('/api/notifications/welcome', async ({ body }: any) => {
    const { customerId, tenantId } = body;

    const customer = await getCustomer(customerId);

    const results = await notificationService.sendWelcomeMessage(
      customer,
      tenantId
    );

    return { success: true, results };
  });

  return app;
}

// Example: Environment configuration for your .env file
/*
# Add these to your .env file:

# Tenant 1 (e.g., your main domain)
TENANT_1_ID=main-tenant
TENANT_1_DOMAIN=yourcompany.com
TENANT_1_EMAIL_PROVIDER=resend
TENANT_1_EMAIL_API_KEY=re_your_resend_key
TENANT_1_TWILIO_ACCOUNT_SID=ACyour_twilio_sid
TENANT_1_TWILIO_AUTH_TOKEN=your_twilio_token
TENANT_1_TWILIO_PHONE_NUMBER=+1234567890
TENANT_1_TWILIO_WHATSAPP_NUMBER=+1234567890

# Tenant 2 (e.g., white-label domain)
TENANT_2_ID=partner-tenant
TENANT_2_DOMAIN=partner.com
TENANT_2_EMAIL_PROVIDER=zeptomail
TENANT_2_EMAIL_API_KEY=zm_your_zeptomail_key
TENANT_2_TWILIO_ACCOUNT_SID=ACpartner_twilio_sid
TENANT_2_TWILIO_AUTH_TOKEN=partner_twilio_token
TENANT_2_TWILIO_PHONE_NUMBER=+0987654321
TENANT_2_TWILIO_WHATSAPP_NUMBER=+0987654321
*/

// Placeholder functions (implement these based on your database)
async function getShipment(id: string) {
  // Return shipment data from your database
  return {
    id,
    status: 'In Transit',
    trackingNumber: 'TRK123456789',
  };
}

async function getCustomer(id: string) {
  // Return customer data from your database
  return {
    email: 'customer@example.com',
    phone: '+1234567890',
    name: 'John Doe',
  };
}
