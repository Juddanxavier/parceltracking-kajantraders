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
import { TemplateService } from '../templates/service';

export class CommunicationsService {
  private static instance: CommunicationManager;
  private static templateService: TemplateService | null = null;

  /**
   * Initialize the template service (should be called during app startup)
   */
  static setTemplateService(service: TemplateService): void {
    this.templateService = service;
  }

  static getTemplateService(): TemplateService {
    if (!this.templateService) {
      throw new Error(
        'TemplateService not initialized. Call setTemplateService() during app startup.'
      );
    }
    return this.templateService;
  }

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
    statusDescription?: string;
    estimatedDelivery?: string;
    tenantId?: string;
    domain?: string;
  }): Promise<{ email: SendResult; sms?: SendResult }> {
    const manager = this.getInstance();
    const templateService = this.getTemplateService();
    const {
      customerEmail,
      customerPhone,
      customerName,
      trackingNumber,
      status,
      statusDescription,
      estimatedDelivery,
      tenantId,
      domain,
    } = params;

    const effectiveDomain = domain || 'yourcompany.com';
    const trackingUrl = `https://${effectiveDomain}/track/${trackingNumber}`;

    // Prepare template variables
    const templateData = {
      customerName,
      trackingNumber,
      status,
      statusDescription,
      trackingUrl,
      domain: effectiveDomain,
      estimatedDelivery,
    };

    // Render email templates using TemplateService
    const emailHtml = templateService.render(
      'shipment-status-update',
      'email-html',
      templateData,
      tenantId
    );

    const emailText = templateService.render(
      'shipment-status-update',
      'email-text',
      templateData,
      tenantId
    );

    // Send email notification
    const emailResult = await manager.sendEmail(
      {
        to: customerEmail,
        from: `noreply@${effectiveDomain}`,
        subject: `Shipment Update - ${trackingNumber}`,
        html: emailHtml,
        text: emailText,
      },
      tenantId,
      domain
    );

    const result: { email: SendResult; sms?: SendResult } = {
      email: emailResult,
    };

    // Send SMS if phone number is provided
    if (customerPhone) {
      // Render SMS template
      const smsBody = templateService.render(
        'shipment-status-update',
        'sms',
        templateData,
        tenantId
      );

      const smsResult = await manager.sendSMS(
        {
          to: customerPhone,
          from: '', // Will use tenant config
          body: smsBody,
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
    deliveryTime?: string;
    signedBy?: string;
    tenantId?: string;
    domain?: string;
  }): Promise<{ email: SendResult; sms?: SendResult; whatsapp?: SendResult }> {
    const manager = this.getInstance();
    const templateService = this.getTemplateService();
    const {
      customerEmail,
      customerPhone,
      customerName,
      trackingNumber,
      deliveryAddress,
      deliveryTime,
      signedBy,
      tenantId,
      domain,
    } = params;

    const effectiveDomain = domain || 'yourcompany.com';
    const effectiveDeliveryTime = deliveryTime || new Date().toLocaleString();

    // Prepare template variables
    const templateData = {
      customerName,
      trackingNumber,
      deliveryAddress,
      deliveryTime: effectiveDeliveryTime,
      domain: effectiveDomain,
      signedBy,
    };

    // Render email templates using TemplateService
    const emailHtml = templateService.render(
      'delivery-confirmation',
      'email-html',
      templateData,
      tenantId
    );

    const emailText = templateService.render(
      'delivery-confirmation',
      'email-text',
      templateData,
      tenantId
    );

    // Send email
    const emailResult = await manager.sendEmail(
      {
        to: customerEmail,
        from: `delivery@${effectiveDomain}`,
        subject: `Package Delivered - ${trackingNumber}`,
        html: emailHtml,
        text: emailText,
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
      // Render SMS template
      const smsBody = templateService.render(
        'delivery-confirmation',
        'sms',
        templateData,
        tenantId
      );

      const smsResult = await manager.sendSMS(
        {
          to: customerPhone,
          from: '',
          body: smsBody,
        },
        tenantId,
        domain
      );

      result.sms = smsResult;

      // Render WhatsApp template
      const whatsappBody = templateService.render(
        'delivery-confirmation',
        'whatsapp',
        templateData,
        tenantId
      );

      // Also try WhatsApp
      const whatsappResult = await manager.sendWhatsApp(
        {
          to: customerPhone,
          from: '',
          body: whatsappBody,
        },
        tenantId,
        domain
      );

      result.whatsapp = whatsappResult;
    }

    return result;
  }
}
