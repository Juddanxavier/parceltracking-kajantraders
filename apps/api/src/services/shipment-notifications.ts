/** @format */

import { CommunicationsService } from './communications';
import { logger } from '../utils/logger';
import { db } from '../db';
import {
  notificationLog,
  type NewNotificationLog,
} from '../db/schema/notification-log';
import { eq, desc } from 'drizzle-orm';
import type { Shipment } from '../db/schema/shipments';
import type { NotificationService } from './notification';
import { TemplateService } from '../templates/service';

export interface CustomerInfo {
  email: string;
  phone?: string;
  whatsapp?: string;
  name: string;
}

export class ShipmentNotificationService {
  private static notificationService: NotificationService | null = null;
  private static templateService: TemplateService | null = null;

  /**
   * Initialize the template service (should be called during app startup)
   */
  static setTemplateService(service: TemplateService): void {
    this.templateService = service;
  }

  /**
   * Get the template service instance
   */
  private static getTemplateService(): TemplateService {
    if (!this.templateService) {
      throw new Error(
        'TemplateService not initialized. Call setTemplateService() during app startup.'
      );
    }
    return this.templateService;
  }

  /**
   * Initialize the notification service for in-app notifications
   */
  static setNotificationService(service: NotificationService) {
    this.notificationService = service;
  }
  /**
   * Send notification when shipment status changes
   */
  static async notifyStatusChange(
    shipment: Pick<
      Shipment,
      'id' | 'trackingNumber' | 'status' | 'tenantId' | 'userId' | 'assignedTo'
    >,
    customer: CustomerInfo,
    domain?: string
  ) {
    try {
      const templateService = this.getTemplateService();
      const effectiveDomain = domain || 'yourcompany.com';
      const trackingUrl = `https://${effectiveDomain}/track/${shipment.trackingNumber}`;

      // Prepare template variables
      const templateData = {
        customerName: customer.name,
        trackingNumber: shipment.trackingNumber,
        status: shipment.status,
        trackingUrl,
        domain: effectiveDomain,
      };

      // Render in-app notification message using template
      const notificationMessage = templateService.render(
        'shipment-status-update',
        'notification',
        templateData,
        shipment.tenantId || undefined
      );

      // Send email and SMS via CommunicationsService (which already uses templates)
      const result = await CommunicationsService.sendShipmentNotification({
        customerEmail: customer.email,
        customerPhone: customer.phone,
        customerName: customer.name,
        trackingNumber: shipment.trackingNumber,
        status: shipment.status,
        tenantId: shipment.tenantId || undefined,
        domain,
      });

      // Log email notification
      await this.logNotification({
        shipmentId: shipment.id,
        channel: 'email',
        status: shipment.status,
        recipient: customer.email,
        messageId: result.email.messageId,
        provider: 'email',
        success: result.email.success,
        errorMessage: result.email.error,
        tenantId: shipment.tenantId || undefined,
      });

      // Log SMS notification if sent
      if (result.sms) {
        await this.logNotification({
          shipmentId: shipment.id,
          channel: 'sms',
          status: shipment.status,
          recipient: customer.phone || '',
          messageId: result.sms.messageId,
          provider: 'sms',
          success: result.sms.success,
          errorMessage: result.sms.error,
          tenantId: shipment.tenantId || undefined,
        });
      }

      // Send in-app WebSocket notification to assigned user using template
      if (this.notificationService && shipment.assignedTo) {
        try {
          await this.notificationService.sendToUser(shipment.assignedTo, {
            type: this.getNotificationTypeForStatus(shipment.status),
            title: 'Shipment Status Update',
            message: notificationMessage,
            data: {
              shipmentId: shipment.id,
              trackingNumber: shipment.trackingNumber,
              status: shipment.status,
              customerName: customer.name,
            },
          });

          logger.info('In-app notification sent for status change', {
            trackingNumber: shipment.trackingNumber,
            status: shipment.status,
            assignedTo: shipment.assignedTo,
          });
        } catch (notificationError) {
          logger.error('Failed to send in-app notification', {
            trackingNumber: shipment.trackingNumber,
            error:
              notificationError instanceof Error
                ? notificationError.message
                : 'Unknown error',
          });
          // Don't throw - in-app notification failure shouldn't break the flow
        }
      }

      logger.info('Shipment notification sent', {
        trackingNumber: shipment.trackingNumber,
        status: shipment.status,
        email: result.email.success,
        sms: result.sms?.success,
      });

      return result;
    } catch (error) {
      logger.error('Failed to send shipment notification', {
        trackingNumber: shipment.trackingNumber,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Send delivery confirmation
   */
  static async notifyDelivery(
    shipment: Pick<
      Shipment,
      'id' | 'trackingNumber' | 'tenantId' | 'userId' | 'assignedTo'
    >,
    customer: CustomerInfo,
    deliveryAddress: string,
    domain?: string
  ) {
    try {
      const templateService = this.getTemplateService();
      const effectiveDomain = domain || 'yourcompany.com';
      const deliveryTime = new Date().toLocaleString();

      // Prepare template variables
      const templateData = {
        customerName: customer.name,
        trackingNumber: shipment.trackingNumber,
        deliveryAddress,
        deliveryTime,
        domain: effectiveDomain,
      };

      // Render in-app notification message using template
      const notificationMessage = templateService.render(
        'delivery-confirmation',
        'notification',
        templateData,
        shipment.tenantId || undefined
      );

      // Send email, SMS, and WhatsApp via CommunicationsService (which already uses templates)
      const result = await CommunicationsService.sendDeliveryAlert({
        customerEmail: customer.email,
        customerPhone: customer.phone,
        customerName: customer.name,
        trackingNumber: shipment.trackingNumber,
        deliveryAddress,
        deliveryTime,
        tenantId: shipment.tenantId || undefined,
        domain,
      });

      // Log email notification
      await this.logNotification({
        shipmentId: shipment.id,
        channel: 'email',
        status: 'delivered',
        recipient: customer.email,
        messageId: result.email.messageId,
        provider: 'email',
        success: result.email.success,
        errorMessage: result.email.error,
        tenantId: shipment.tenantId || undefined,
      });

      // Log SMS notification if sent
      if (result.sms) {
        await this.logNotification({
          shipmentId: shipment.id,
          channel: 'sms',
          status: 'delivered',
          recipient: customer.phone || '',
          messageId: result.sms.messageId,
          provider: 'sms',
          success: result.sms.success,
          errorMessage: result.sms.error,
          tenantId: shipment.tenantId || undefined,
        });
      }

      // Log WhatsApp notification if sent
      if (result.whatsapp) {
        await this.logNotification({
          shipmentId: shipment.id,
          channel: 'whatsapp',
          status: 'delivered',
          recipient: customer.whatsapp || customer.phone || '',
          messageId: result.whatsapp.messageId,
          provider: 'whatsapp',
          success: result.whatsapp.success,
          errorMessage: result.whatsapp.error,
          tenantId: shipment.tenantId || undefined,
        });
      }

      // Send in-app WebSocket notification to assigned user using template
      if (this.notificationService && shipment.assignedTo) {
        try {
          await this.notificationService.sendToUser(shipment.assignedTo, {
            type: 'success',
            title: 'Shipment Delivered',
            message: notificationMessage,
            data: {
              shipmentId: shipment.id,
              trackingNumber: shipment.trackingNumber,
              status: 'delivered',
              deliveryAddress,
              customerName: customer.name,
            },
          });

          logger.info('In-app notification sent for delivery', {
            trackingNumber: shipment.trackingNumber,
            assignedTo: shipment.assignedTo,
          });
        } catch (notificationError) {
          logger.error('Failed to send in-app delivery notification', {
            trackingNumber: shipment.trackingNumber,
            error:
              notificationError instanceof Error
                ? notificationError.message
                : 'Unknown error',
          });
          // Don't throw - in-app notification failure shouldn't break the flow
        }
      }

      logger.info('Delivery notification sent', {
        trackingNumber: shipment.trackingNumber,
        email: result.email.success,
        sms: result.sms?.success,
        whatsapp: result.whatsapp?.success,
      });

      return result;
    } catch (error) {
      logger.error('Failed to send delivery notification', {
        trackingNumber: shipment.trackingNumber,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Send welcome message to new customers
   */
  static async sendWelcome(
    customer: CustomerInfo,
    tenantId?: string,
    domain?: string
  ) {
    try {
      const result = await CommunicationsService.sendWelcomeEmail({
        customerEmail: customer.email,
        customerName: customer.name,
        tenantId,
        domain,
      });

      logger.info('Welcome email sent', {
        email: customer.email,
        success: result.success,
      });

      return result;
    } catch (error) {
      logger.error('Failed to send welcome email', {
        email: customer.email,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Log notification attempt to database
   */
  private static async logNotification(data: {
    shipmentId: string;
    channel: 'email' | 'sms' | 'whatsapp';
    status: string;
    recipient: string;
    messageId?: string;
    provider: string;
    success: boolean;
    errorMessage?: string;
    tenantId?: string;
  }) {
    try {
      const logEntry: NewNotificationLog = {
        shipmentId: data.shipmentId,
        channel: data.channel,
        status: data.status as any, // Cast to enum type
        recipient: data.recipient,
        messageId: data.messageId || null,
        provider: data.provider,
        success: data.success,
        errorMessage: data.errorMessage || null,
        tenantId: data.tenantId || null,
      };

      await db.insert(notificationLog).values(logEntry);
    } catch (error) {
      logger.error('Failed to log notification', {
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
      });
      // Don't throw here - logging failure shouldn't break notification flow
    }
  }

  /**
   * Get notification history for a shipment
   */
  static async getNotificationHistory(shipmentId: string) {
    try {
      const history = await db
        .select()
        .from(notificationLog)
        .where(eq(notificationLog.shipmentId, shipmentId))
        .orderBy(desc(notificationLog.sentAt));

      return history;
    } catch (error) {
      logger.error('Failed to get notification history', {
        shipmentId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return [];
    }
  }

  /**
   * Retry failed notification
   */
  static async retryFailedNotification(
    shipment: Pick<Shipment, 'id' | 'trackingNumber' | 'status' | 'tenantId'>,
    customer: CustomerInfo,
    channel: 'email' | 'sms' | 'whatsapp',
    domain?: string
  ) {
    try {
      let result;

      if (channel === 'email') {
        result = await CommunicationsService.sendShipmentNotification({
          customerEmail: customer.email,
          customerName: customer.name,
          trackingNumber: shipment.trackingNumber,
          status: shipment.status,
          tenantId: shipment.tenantId || undefined,
          domain,
        });

        await this.logNotification({
          shipmentId: shipment.id,
          channel: 'email',
          status: shipment.status,
          recipient: customer.email,
          messageId: result.email.messageId,
          provider: 'email',
          success: result.email.success,
          errorMessage: result.email.error,
          tenantId: shipment.tenantId || undefined,
        });

        return result.email;
      } else if (channel === 'sms' && customer.phone) {
        result = await CommunicationsService.sendShipmentNotification({
          customerEmail: customer.email,
          customerPhone: customer.phone,
          customerName: customer.name,
          trackingNumber: shipment.trackingNumber,
          status: shipment.status,
          tenantId: shipment.tenantId || undefined,
          domain,
        });

        if (result.sms) {
          await this.logNotification({
            shipmentId: shipment.id,
            channel: 'sms',
            status: shipment.status,
            recipient: customer.phone,
            messageId: result.sms.messageId,
            provider: 'sms',
            success: result.sms.success,
            errorMessage: result.sms.error,
            tenantId: shipment.tenantId || undefined,
          });

          return result.sms;
        }
      }

      throw new Error(`Unsupported channel: ${channel}`);
    } catch (error) {
      logger.error('Failed to retry notification', {
        shipmentId: shipment.id,
        channel,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Determine domain from tenant ID or use default
   */
  static getDomainForTenant(tenantId?: string): string | undefined {
    const manager = CommunicationsService.getInstance();
    const domains = manager.getTenantDomains();

    // You can implement your own logic here to map tenant to domain
    // For now, just return the first domain if available
    return domains.length > 0 ? domains[0] : undefined;
  }

  /**
   * Get notification type based on shipment status
   */
  private static getNotificationTypeForStatus(
    status: string
  ): 'info' | 'success' | 'warning' | 'error' {
    switch (status) {
      case 'delivered':
        return 'success';
      case 'exception':
      case 'cancelled':
        return 'error';
      case 'out_for_delivery':
        return 'info';
      case 'in_transit':
        return 'info';
      default:
        return 'info';
    }
  }

  /**
   * Send notification when shipment is created
   */
  static async notifyShipmentCreated(
    shipment: Pick<
      Shipment,
      'id' | 'trackingNumber' | 'tenantId' | 'userId' | 'assignedTo' | 'carrier'
    >,
    customer?: CustomerInfo
  ) {
    try {
      // Send in-app notification to assigned user
      if (this.notificationService && shipment.assignedTo) {
        await this.notificationService.sendToUser(shipment.assignedTo, {
          type: 'info',
          title: 'New Shipment Created',
          message: `A new shipment has been created: ${shipment.trackingNumber}`,
          data: {
            shipmentId: shipment.id,
            trackingNumber: shipment.trackingNumber,
            carrier: shipment.carrier,
            customerName: customer?.name,
          },
        });

        logger.info('In-app notification sent for shipment creation', {
          trackingNumber: shipment.trackingNumber,
          assignedTo: shipment.assignedTo,
        });
      }
    } catch (error) {
      logger.error('Failed to send shipment creation notification', {
        trackingNumber: shipment.trackingNumber,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Don't throw - notification failure shouldn't break shipment creation
    }
  }
}
