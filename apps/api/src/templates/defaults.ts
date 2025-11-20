/** @format */

import type { NotificationTemplateType, CommunicationChannel } from './types';

/**
 * Default notification templates
 * Organized by notification type and communication channel
 */
export const defaultTemplates: Record<
  NotificationTemplateType,
  Partial<Record<CommunicationChannel, string>>
> = {
  'shipment-status-update': {
    'email-html': `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Shipment Status Update</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
    <h2 style="color: #2c3e50; margin-top: 0;">Shipment Status Update</h2>
    
    <p>Hello {{customerName}},</p>
    
    <p>Your shipment <strong>{{trackingNumber}}</strong> has been updated:</p>
    
    <div style="background-color: #fff; padding: 15px; border-left: 4px solid #3498db; margin: 20px 0;">
      <p style="margin: 0; font-size: 18px; font-weight: bold; color: #3498db;">{{status}}</p>
    </div>
    
    <p>
      <a href="{{trackingUrl}}" style="display: inline-block; background-color: #3498db; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 4px; margin-top: 10px;">Track Your Shipment</a>
    </p>
    
    <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
    
    <p style="font-size: 12px; color: #666;">
      This is an automated notification from {{domain}}. Please do not reply to this email.
    </p>
  </div>
</body>
</html>`,

    'email-text': `Hello {{customerName}},

Your shipment {{trackingNumber}} has been updated:

Status: {{status}}

Track your shipment: {{trackingUrl}}

---
This is an automated notification from {{domain}}.`,

    sms: `Shipment {{trackingNumber}} status: {{status}}. Track: {{trackingUrl}}`,

    whatsapp: `📦 *Shipment Update*

Hello {{customerName}},

Your shipment *{{trackingNumber}}* has been updated:

*Status:* {{status}}

Track your shipment: {{trackingUrl}}`,

    notification: `Shipment {{trackingNumber}} status changed to {{status}}`,
  },

  'delivery-confirmation': {
    'email-html': `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Delivery Confirmation</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
    <h2 style="color: #27ae60; margin-top: 0;">✓ Delivery Confirmed</h2>
    
    <p>Hello {{customerName}},</p>
    
    <p>Great news! Your shipment has been successfully delivered.</p>
    
    <div style="background-color: #fff; padding: 15px; border-left: 4px solid #27ae60; margin: 20px 0;">
      <p style="margin: 0;"><strong>Tracking Number:</strong> {{trackingNumber}}</p>
      <p style="margin: 10px 0 0 0;"><strong>Delivered To:</strong> {{deliveryAddress}}</p>
      <p style="margin: 10px 0 0 0;"><strong>Delivery Time:</strong> {{deliveryTime}}</p>
    </div>
    
    <p>Thank you for choosing our service!</p>
    
    <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
    
    <p style="font-size: 12px; color: #666;">
      This is an automated notification from {{domain}}. Please do not reply to this email.
    </p>
  </div>
</body>
</html>`,

    'email-text': `Hello {{customerName}},

Great news! Your shipment has been successfully delivered.

Tracking Number: {{trackingNumber}}
Delivered To: {{deliveryAddress}}
Delivery Time: {{deliveryTime}}

Thank you for choosing our service!

---
This is an automated notification from {{domain}}.`,

    sms: `Shipment {{trackingNumber}} delivered at {{deliveryTime}} to {{deliveryAddress}}.`,

    whatsapp: `✅ *Delivery Confirmed*

Hello {{customerName}},

Your shipment has been successfully delivered!

*Tracking Number:* {{trackingNumber}}
*Delivered To:* {{deliveryAddress}}
*Delivery Time:* {{deliveryTime}}

Thank you for choosing our service!`,

    notification: `Shipment {{trackingNumber}} delivered at {{deliveryTime}}`,
  },

  'welcome-message': {},
  'password-reset': {},
  'shipment-created': {},
  'shipment-exception': {},
};
