/**
 * CommunicationsService Template Integration Tests
 *
 * Tests to verify that CommunicationsService correctly integrates with TemplateService
 *
 * @format
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CommunicationsService } from '../communications';

// Mock the CommunicationManager to avoid actual API calls
vi.mock('@workspace/communications', () => ({
  CommunicationManager: vi.fn().mockImplementation(() => ({
    sendEmail: vi.fn().mockResolvedValue({
      success: true,
      messageId: 'test-message-id',
    }),
    sendSMS: vi.fn().mockResolvedValue({
      success: true,
      messageId: 'test-sms-id',
    }),
    sendWhatsApp: vi.fn().mockResolvedValue({
      success: true,
      messageId: 'test-whatsapp-id',
    }),
  })),
  createConfigFromEnv: vi.fn().mockReturnValue([]),
}));

describe('CommunicationsService Template Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('sendShipmentNotification with templates', () => {
    it('should render email templates with provided data', async () => {
      const manager = CommunicationsService.getInstance();
      const sendEmailSpy = vi.spyOn(manager, 'sendEmail');

      await CommunicationsService.sendShipmentNotification({
        customerEmail: 'test@example.com',
        customerName: 'John Doe',
        trackingNumber: 'TRK123',
        status: 'In Transit',
        domain: 'example.com',
      });

      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@example.com',
          from: 'noreply@example.com',
          subject: 'Shipment Update - TRK123',
          html: expect.stringContaining('John Doe'),
          text: expect.stringContaining('TRK123'),
        }),
        undefined,
        'example.com'
      );

      // Verify template variables are substituted
      const emailCall = sendEmailSpy.mock.calls[0][0];
      expect(emailCall.html).toContain('John Doe');
      expect(emailCall.html).toContain('TRK123');
      expect(emailCall.html).toContain('In Transit');
      expect(emailCall.html).toContain('https://example.com/track/TRK123');
    });

    it('should render SMS templates when phone number is provided', async () => {
      const manager = CommunicationsService.getInstance();
      const sendSMSSpy = vi.spyOn(manager, 'sendSMS');

      await CommunicationsService.sendShipmentNotification({
        customerEmail: 'test@example.com',
        customerPhone: '+1234567890',
        customerName: 'John Doe',
        trackingNumber: 'TRK123',
        status: 'In Transit',
        domain: 'example.com',
      });

      expect(sendSMSSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: '+1234567890',
          body: expect.stringContaining('TRK123'),
        }),
        undefined,
        'example.com'
      );

      // Verify SMS template variables are substituted
      const smsCall = sendSMSSpy.mock.calls[0][0];
      expect(smsCall.body).toContain('TRK123');
      expect(smsCall.body).toContain('In Transit');
    });

    it('should support optional template variables', async () => {
      const manager = CommunicationsService.getInstance();
      const sendEmailSpy = vi.spyOn(manager, 'sendEmail');

      await CommunicationsService.sendShipmentNotification({
        customerEmail: 'test@example.com',
        customerName: 'John Doe',
        trackingNumber: 'TRK123',
        status: 'In Transit',
        statusDescription: 'Package is on the way',
        estimatedDelivery: '2024-12-25',
        domain: 'example.com',
      });

      expect(sendEmailSpy).toHaveBeenCalled();
    });

    it('should work with tenant-specific templates', async () => {
      const templateService = CommunicationsService.getTemplateService();

      // Set up a tenant-specific template
      templateService.setTenantTemplates('tenant-123', {
        'shipment-status-update': {
          'email-html': '<html>Custom template for {{customerName}}</html>',
          'email-text': 'Custom text for {{customerName}}',
          sms: 'Custom SMS: {{trackingNumber}}',
        },
      });

      const manager = CommunicationsService.getInstance();
      const sendEmailSpy = vi.spyOn(manager, 'sendEmail');

      await CommunicationsService.sendShipmentNotification({
        customerEmail: 'test@example.com',
        customerName: 'John Doe',
        trackingNumber: 'TRK123',
        status: 'In Transit',
        tenantId: 'tenant-123',
        domain: 'example.com',
      });

      expect(sendEmailSpy).toHaveBeenCalled();
      const emailCall = sendEmailSpy.mock.calls[0][0];
      expect(emailCall.html).toContain('Custom template for John Doe');
    });
  });

  describe('sendDeliveryAlert with templates', () => {
    it('should render delivery confirmation templates', async () => {
      const manager = CommunicationsService.getInstance();
      const sendEmailSpy = vi.spyOn(manager, 'sendEmail');

      await CommunicationsService.sendDeliveryAlert({
        customerEmail: 'test@example.com',
        customerName: 'John Doe',
        trackingNumber: 'TRK123',
        deliveryAddress: '123 Main St',
        deliveryTime: '2024-12-20 10:30 AM',
        domain: 'example.com',
      });

      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@example.com',
          from: 'delivery@example.com',
          subject: 'Package Delivered - TRK123',
        }),
        undefined,
        'example.com'
      );

      // Verify template variables are substituted
      const emailCall = sendEmailSpy.mock.calls[0][0];
      expect(emailCall.html).toContain('John Doe');
      expect(emailCall.html).toContain('TRK123');
      expect(emailCall.html).toContain('123 Main St');
      expect(emailCall.html).toContain('2024-12-20 10:30 AM');
    });

    it('should render SMS and WhatsApp templates when phone is provided', async () => {
      const manager = CommunicationsService.getInstance();
      const sendSMSSpy = vi.spyOn(manager, 'sendSMS');
      const sendWhatsAppSpy = vi.spyOn(manager, 'sendWhatsApp');

      await CommunicationsService.sendDeliveryAlert({
        customerEmail: 'test@example.com',
        customerPhone: '+1234567890',
        customerName: 'John Doe',
        trackingNumber: 'TRK123',
        deliveryAddress: '123 Main St',
        deliveryTime: '2024-12-20 10:30 AM',
        domain: 'example.com',
      });

      expect(sendSMSSpy).toHaveBeenCalled();
      expect(sendWhatsAppSpy).toHaveBeenCalled();

      // Verify SMS template
      const smsCall = sendSMSSpy.mock.calls[0][0];
      expect(smsCall.body).toContain('TRK123');
      expect(smsCall.body).toContain('123 Main St');

      // Verify WhatsApp template
      const whatsappCall = sendWhatsAppSpy.mock.calls[0][0];
      expect(whatsappCall.body).toContain('John Doe');
      expect(whatsappCall.body).toContain('TRK123');
    });
  });

  describe('TemplateService integration', () => {
    it('should provide access to TemplateService', () => {
      const templateService = CommunicationsService.getTemplateService();
      expect(templateService).toBeDefined();
      expect(typeof templateService.render).toBe('function');
    });

    it('should reuse the same TemplateService instance', () => {
      const service1 = CommunicationsService.getTemplateService();
      const service2 = CommunicationsService.getTemplateService();
      expect(service1).toBe(service2);
    });
  });
});
