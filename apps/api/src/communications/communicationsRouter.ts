/** @format */

import { Elysia, t } from 'elysia';
import { CommunicationsService } from '../services/communications';
import { logger } from '../utils/logger';

export const communicationsRouter = new Elysia({ prefix: '/communications' })
  .post(
    '/send-shipment-notification',
    async ({ body }) => {
      try {
        const result = await CommunicationsService.sendShipmentNotification({
          customerEmail: body.customerEmail,
          customerPhone: body.customerPhone,
          customerName: body.customerName,
          trackingNumber: body.trackingNumber,
          status: body.status,
          tenantId: body.tenantId,
          domain: body.domain,
        });

        logger.info('Shipment notification sent', {
          trackingNumber: body.trackingNumber,
          email: result.email.success,
          sms: result.sms?.success,
        });

        return {
          success: true,
          results: result,
        };
      } catch (error) {
        logger.error('Failed to send shipment notification', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    },
    {
      body: t.Object({
        customerEmail: t.String({ format: 'email' }),
        customerPhone: t.Optional(t.String()),
        customerName: t.String(),
        trackingNumber: t.String(),
        status: t.String(),
        tenantId: t.Optional(t.String()),
        domain: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/send-welcome-email',
    async ({ body }) => {
      try {
        const result = await CommunicationsService.sendWelcomeEmail({
          customerEmail: body.customerEmail,
          customerName: body.customerName,
          tenantId: body.tenantId,
          domain: body.domain,
        });

        logger.info('Welcome email sent', {
          email: body.customerEmail,
          success: result.success,
        });

        return {
          success: true,
          result,
        };
      } catch (error) {
        logger.error('Failed to send welcome email', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    },
    {
      body: t.Object({
        customerEmail: t.String({ format: 'email' }),
        customerName: t.String(),
        tenantId: t.Optional(t.String()),
        domain: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/send-password-reset',
    async ({ body }) => {
      try {
        const result = await CommunicationsService.sendPasswordResetEmail({
          customerEmail: body.customerEmail,
          customerName: body.customerName,
          resetToken: body.resetToken,
          tenantId: body.tenantId,
          domain: body.domain,
        });

        logger.info('Password reset email sent', {
          email: body.customerEmail,
          success: result.success,
        });

        return {
          success: true,
          result,
        };
      } catch (error) {
        logger.error('Failed to send password reset email', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    },
    {
      body: t.Object({
        customerEmail: t.String({ format: 'email' }),
        customerName: t.String(),
        resetToken: t.String(),
        tenantId: t.Optional(t.String()),
        domain: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/send-delivery-alert',
    async ({ body }) => {
      try {
        const result = await CommunicationsService.sendDeliveryAlert({
          customerEmail: body.customerEmail,
          customerPhone: body.customerPhone,
          customerName: body.customerName,
          trackingNumber: body.trackingNumber,
          deliveryAddress: body.deliveryAddress,
          tenantId: body.tenantId,
          domain: body.domain,
        });

        logger.info('Delivery alert sent', {
          trackingNumber: body.trackingNumber,
          email: result.email.success,
          sms: result.sms?.success,
          whatsapp: result.whatsapp?.success,
        });

        return {
          success: true,
          results: result,
        };
      } catch (error) {
        logger.error('Failed to send delivery alert', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    },
    {
      body: t.Object({
        customerEmail: t.String({ format: 'email' }),
        customerPhone: t.Optional(t.String()),
        customerName: t.String(),
        trackingNumber: t.String(),
        deliveryAddress: t.String(),
        tenantId: t.Optional(t.String()),
        domain: t.Optional(t.String()),
      }),
    }
  )
  .get('/health', () => {
    const manager = CommunicationsService.getInstance();
    return {
      status: 'healthy',
      tenants: manager.getTenantIds(),
      domains: manager.getTenantDomains(),
    };
  });
