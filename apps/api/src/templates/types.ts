/** @format */

import { z } from 'zod';

/**
 * Notification template types
 */
export type NotificationTemplateType =
  | 'shipment-status-update'
  | 'delivery-confirmation'
  | 'welcome-message'
  | 'password-reset'
  | 'shipment-created'
  | 'shipment-exception';

/**
 * Communication channels for notifications
 */
export type CommunicationChannel =
  | 'email-html'
  | 'email-text'
  | 'sms'
  | 'whatsapp'
  | 'notification';

/**
 * Template variable interfaces for each notification type
 */

export interface ShipmentStatusUpdateVariables {
  customerName: string;
  trackingNumber: string;
  status: string;
  statusDescription?: string;
  trackingUrl: string;
  domain: string;
  estimatedDelivery?: string;
}

export interface DeliveryConfirmationVariables {
  customerName: string;
  trackingNumber: string;
  deliveryAddress: string;
  deliveryTime: string;
  domain: string;
  signedBy?: string;
}

export interface WelcomeMessageVariables {
  customerName: string;
  domain: string;
  dashboardUrl: string;
  supportEmail: string;
}

export interface PasswordResetVariables {
  customerName: string;
  resetUrl: string;
  expiryTime: string;
  domain: string;
}

export interface ShipmentCreatedVariables {
  trackingNumber: string;
  carrier: string;
  customerName?: string;
  origin?: string;
  destination?: string;
}

export interface ShipmentExceptionVariables {
  customerName: string;
  trackingNumber: string;
  exceptionType: string;
  exceptionMessage: string;
  trackingUrl: string;
  supportPhone: string;
  supportEmail: string;
}

/**
 * Map notification types to their variable interfaces
 */
export interface TemplateVariables {
  'shipment-status-update': ShipmentStatusUpdateVariables;
  'delivery-confirmation': DeliveryConfirmationVariables;
  'welcome-message': WelcomeMessageVariables;
  'password-reset': PasswordResetVariables;
  'shipment-created': ShipmentCreatedVariables;
  'shipment-exception': ShipmentExceptionVariables;
}

/**
 * Zod schemas for runtime validation of template variables
 */

export const ShipmentStatusUpdateSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  trackingNumber: z.string().min(1, 'Tracking number is required'),
  status: z.string().min(1, 'Status is required'),
  statusDescription: z.string().optional(),
  trackingUrl: z.string().url('Invalid tracking URL'),
  domain: z.string().min(1, 'Domain is required'),
  estimatedDelivery: z.string().optional(),
});

export const DeliveryConfirmationSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  trackingNumber: z.string().min(1, 'Tracking number is required'),
  deliveryAddress: z.string().min(1, 'Delivery address is required'),
  deliveryTime: z.string().min(1, 'Delivery time is required'),
  domain: z.string().min(1, 'Domain is required'),
  signedBy: z.string().optional(),
});

export const WelcomeMessageSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  domain: z.string().min(1, 'Domain is required'),
  dashboardUrl: z.string().url('Invalid dashboard URL'),
  supportEmail: z.string().email('Invalid support email'),
});

export const PasswordResetSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  resetUrl: z.string().url('Invalid reset URL'),
  expiryTime: z.string().min(1, 'Expiry time is required'),
  domain: z.string().min(1, 'Domain is required'),
});

export const ShipmentCreatedSchema = z.object({
  trackingNumber: z.string().min(1, 'Tracking number is required'),
  carrier: z.string().min(1, 'Carrier is required'),
  customerName: z.string().optional(),
  origin: z.string().optional(),
  destination: z.string().optional(),
});

export const ShipmentExceptionSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  trackingNumber: z.string().min(1, 'Tracking number is required'),
  exceptionType: z.string().min(1, 'Exception type is required'),
  exceptionMessage: z.string().min(1, 'Exception message is required'),
  trackingUrl: z.string().url('Invalid tracking URL'),
  supportPhone: z.string().min(1, 'Support phone is required'),
  supportEmail: z.string().email('Invalid support email'),
});

/**
 * Map of template types to their Zod schemas
 */
export const TemplateSchemas: Record<NotificationTemplateType, z.ZodSchema> = {
  'shipment-status-update': ShipmentStatusUpdateSchema,
  'delivery-confirmation': DeliveryConfirmationSchema,
  'welcome-message': WelcomeMessageSchema,
  'password-reset': PasswordResetSchema,
  'shipment-created': ShipmentCreatedSchema,
  'shipment-exception': ShipmentExceptionSchema,
};

/**
 * Template metadata interface
 */
export interface TemplateMetadata {
  type: NotificationTemplateType;
  channel: CommunicationChannel;
  path: string;
  tenantId?: string;
  version?: string;
}

/**
 * Render options for template rendering
 */
export interface RenderOptions {
  escapeHtml?: boolean;
  strictMode?: boolean;
  defaultValues?: Record<string, any>;
}

/**
 * Result of template rendering
 */
export interface RenderResult {
  success: boolean;
  content?: string;
  error?: string;
  missingVariables?: string[];
}
