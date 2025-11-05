/** @format */

import {
  CommunicationManager,
  createConfigFromEnv,
  type EmailMessage,
  type SMSMessage,
  type WhatsAppMessage,
  type SendResult,
} from '@workspace/communications';
import { env } from '../config/environment';
import { logger } from '../utils/logger';

export class CommunicationsService {
  private static instance: CommunicationManager;

  static getInstance(): CommunicationManager {
    if (!this.instance) {
      const configs = createConfigFromEnv({
        // Tenant 1 configuration
        TENANT_1_ID: env.TENANT_1_ID || 'default',
        TENANT_1_DOMAIN: env.TENANT_1_DOMAIN || 'localhost',
        TENANT_1_EMAIL_PROVIDER:
          (env.TENANT_1_EMAIL_PROVIDER as 'resend' | 'zeptomail') || 'resend',
        TENANT_1_EMAIL_API_KEY: env.TENANT_1_EMAIL_API_KEY || '',
        TENANT_1_TWILIO_ACCOUNT_SID: env.TENANT_1_TWILIO_ACCOUNT_SID || '',
        TENANT_1_TWILIO_AUTH_TOKEN: env.TENANT_1_TWILIO_AUTH_TOKEN || '',
        TENANT_1_TWILIO_PHONE_NUMBER: env.TENANT_1_TWILIO_PHONE_NUMBER || '',
        TENANT_1_TWILIO_WHATSAPP_NUMBER:
          env.TENANT_1_TWILIO_WHATSAPP_NUMBER || '',

        // Tenant 2 configuration
        TENANT_2_ID: env.TENANT_2_ID,
        TENANT_2_DOMAIN: env.TENANT_2_DOMAIN,
        TENANT_2_EMAIL_PROVIDER: env.TENANT_2_EMAIL_PROVIDER as
          | 'resend'
          | 'zeptomail',
        TENANT_2_EMAIL_API_KEY: env.TENANT_2_EMAIL_API_KEY,
        TENANT_2_TWILIO_ACCOUNT_SID: env.TENANT_2_TWILIO_ACCOUNT_SID,
        TENANT_2_TWILIO_AUTH_TOKEN: env.TENANT_2_TWILIO_AUTH_TOKEN,
        TENANT_2_TWILIO_PHONE_NUMBER: env.TENANT_2_TWILIO_PHONE_NUMBER,
        TENANT_2_TWILIO_WHATSAPP_NUMBER: env.TENANT_2_TWILIO_WHATSAPP_NUMBER,
      });

      this.instance = new CommunicationManager(configs);
      logger.info(
        `Communications service initialized with ${configs.length} tenant(s)`
      );
    }

    return this.instance;
  }

  // Convenience methods for common use cases
  static async sendShipmentNotification(params: {
    customerEmail: string;
    customerPhone?: string;
    customerName: string;
    trackingNumber: string;
    status: string;
    tenantId?: string;
    domain?: string;
  }): Promise<{ email: SendResult; sms?: SendResult }> {
    const manager = this.getInstance();
    const {
      customerEmail,
      customerPhone,
      customerName,
      trackingNumber,
      status,
      tenantId,
      domain,
    } = params;

    // Send email notification
    const emailResult = await manager.sendEmail(
      {
        to: customerEmail,
        from: `noreply@${domain || 'yourcompany.com'}`,
        subject: `Shipment Update - ${trackingNumber}`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Shipment Update</h2>
          <p>Hello ${customerName},</p>
          <p>Your shipment <strong>${trackingNumber}</strong> status has been updated to:</p>
          <div style="background-color: #f0f8ff; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <h3 style="color: #0066cc; margin: 0;">${status}</h3>
          </div>
          <p>
            <a href="https://${domain || 'yourcompany.com'}/track/${trackingNumber}" 
               style="background-color: #0066cc; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              Track Your Shipment
            </a>
          </p>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            This is an automated message. Please do not reply to this email.
          </p>
        </div>
      `,
        text: `Hello ${customerName}, your shipment ${trackingNumber} status has been updated to: ${status}. Track your shipment at: https://${domain || 'yourcompany.com'}/track/${trackingNumber}`,
      },
      tenantId,
      domain
    );

    const result: { email: SendResult; sms?: SendResult } = {
      email: emailResult,
    };

    // Send SMS if phone number is provided
    if (customerPhone) {
      const smsResult = await manager.sendSMS(
        {
          to: customerPhone,
          from: '', // Will use tenant config
          body: `Shipment ${trackingNumber} status: ${status}. Track: https://${domain || 'yourcompany.com'}/track/${trackingNumber}`,
        },
        tenantId,
        domain
      );

      result.sms = smsResult;
    }

    return result;
  }

  static async sendWelcomeEmail(params: {
    customerEmail: string;
    customerName: string;
    tenantId?: string;
    domain?: string;
  }): Promise<SendResult> {
    const manager = this.getInstance();
    const { customerEmail, customerName, tenantId, domain } = params;

    return await manager.sendEmail(
      {
        to: customerEmail,
        from: `welcome@${domain || 'yourcompany.com'}`,
        subject: 'Welcome to Our Tracking Service!',
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Welcome ${customerName}!</h1>
          <p>Thank you for choosing our parcel tracking service. We're excited to help you stay updated on all your shipments.</p>
          
          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #0066cc; margin-top: 0;">What you can do:</h3>
            <ul style="color: #555;">
              <li>Track multiple shipments in one place</li>
              <li>Get real-time notifications</li>
              <li>View detailed tracking history</li>
              <li>Manage your delivery preferences</li>
            </ul>
          </div>

          <p>
            <a href="https://${domain || 'yourcompany.com'}/dashboard" 
               style="background-color: #0066cc; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Get Started
            </a>
          </p>

          <p style="color: #666; font-size: 14px; margin-top: 30px;">
            If you have any questions, feel free to contact our support team.
          </p>
        </div>
      `,
        text: `Welcome ${customerName}! Thank you for joining our tracking service. Visit https://${domain || 'yourcompany.com'}/dashboard to get started.`,
      },
      tenantId,
      domain
    );
  }

  static async sendPasswordResetEmail(params: {
    customerEmail: string;
    customerName: string;
    resetToken: string;
    tenantId?: string;
    domain?: string;
  }): Promise<SendResult> {
    const manager = this.getInstance();
    const { customerEmail, customerName, resetToken, tenantId, domain } =
      params;

    return await manager.sendEmail(
      {
        to: customerEmail,
        from: `security@${domain || 'yourcompany.com'}`,
        subject: 'Password Reset Request',
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>Hello ${customerName},</p>
          <p>We received a request to reset your password. Click the button below to create a new password:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="https://${domain || 'yourcompany.com'}/reset-password?token=${resetToken}" 
               style="background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Reset Password
            </a>
          </div>

          <p style="color: #666; font-size: 14px;">
            This link will expire in 1 hour for security reasons.
          </p>
          
          <p style="color: #666; font-size: 14px;">
            If you didn't request this password reset, please ignore this email or contact support if you have concerns.
          </p>
        </div>
      `,
        text: `Hello ${customerName}, click this link to reset your password: https://${domain || 'yourcompany.com'}/reset-password?token=${resetToken} (expires in 1 hour)`,
      },
      tenantId,
      domain
    );
  }

  static async sendDeliveryAlert(params: {
    customerEmail: string;
    customerPhone?: string;
    customerName: string;
    trackingNumber: string;
    deliveryAddress: string;
    tenantId?: string;
    domain?: string;
  }): Promise<{ email: SendResult; sms?: SendResult; whatsapp?: SendResult }> {
    const manager = this.getInstance();
    const {
      customerEmail,
      customerPhone,
      customerName,
      trackingNumber,
      deliveryAddress,
      tenantId,
      domain,
    } = params;

    // Send email
    const emailResult = await manager.sendEmail(
      {
        to: customerEmail,
        from: `delivery@${domain || 'yourcompany.com'}`,
        subject: `Package Delivered - ${trackingNumber}`,
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #28a745;">📦 Package Delivered!</h2>
          <p>Hello ${customerName},</p>
          <p>Great news! Your package has been successfully delivered.</p>
          
          <div style="background-color: #d4edda; border: 1px solid #c3e6cb; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Tracking Number:</strong> ${trackingNumber}</p>
            <p><strong>Delivered To:</strong> ${deliveryAddress}</p>
            <p><strong>Delivery Time:</strong> ${new Date().toLocaleString()}</p>
          </div>

          <p>Thank you for using our service!</p>
        </div>
      `,
        text: `Package delivered! Tracking: ${trackingNumber}, Address: ${deliveryAddress}, Time: ${new Date().toLocaleString()}`,
      },
      tenantId,
      domain
    );

    const result: {
      email: SendResult;
      sms?: SendResult;
      whatsapp?: SendResult;
    } = { email: emailResult };

    // Send SMS and WhatsApp if phone number is provided
    if (customerPhone) {
      const message = `📦 Package delivered! Tracking: ${trackingNumber} at ${deliveryAddress}`;

      const smsResult = await manager.sendSMS(
        {
          to: customerPhone,
          from: '',
          body: message,
        },
        tenantId,
        domain
      );

      result.sms = smsResult;

      // Also try WhatsApp
      const whatsappResult = await manager.sendWhatsApp(
        {
          to: customerPhone,
          from: '',
          body: message,
        },
        tenantId,
        domain
      );

      result.whatsapp = whatsappResult;
    }

    return result;
  }
}
