/** @format */

import { CommunicationsService } from './communications';
import { logger } from '../utils/logger';
import type { Shipment } from '../db/schema/shipments';

export interface CustomerInfo {
  email: string;
  phone?: string;
  name: string;
}

export class ShipmentNotificationService {
  /**
   * Send notification when shipment status changes
   */
  static async notifyStatusChange(
    shipment: Pick<Shipment, 'trackingNumber' | 'status' | 'tenantId'>,
    customer: CustomerInfo,
    domain?: string
  ) {
    try {
      const result = await CommunicationsService.sendShipmentNotification({
        customerEmail: customer.email,
        customerPhone: customer.phone,
        customerName: customer.name,
        trackingNumber: shipment.trackingNumber,
        status: shipment.status,
        tenantId: shipment.tenantId || undefined,
        domain,
      });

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
    shipment: Pick<Shipment, 'trackingNumber' | 'tenantId'>,
    customer: CustomerInfo,
    deliveryAddress: string,
    domain?: string
  ) {
    try {
      const result = await CommunicationsService.sendDeliveryAlert({
        customerEmail: customer.email,
        customerPhone: customer.phone,
        customerName: customer.name,
        trackingNumber: shipment.trackingNumber,
        deliveryAddress,
        tenantId: shipment.tenantId || undefined,
        domain,
      });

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
   * Determine domain from tenant ID or use default
   */
  static getDomainForTenant(tenantId?: string): string | undefined {
    const manager = CommunicationsService.getInstance();
    const domains = manager.getTenantDomains();

    // You can implement your own logic here to map tenant to domain
    // For now, just return the first domain if available
    return domains.length > 0 ? domains[0] : undefined;
  }
}
