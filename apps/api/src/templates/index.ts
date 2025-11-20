/**
 * Template System - Centralized notification template management
 *
 * This module provides a type-safe, multi-channel template system for
 * managing notification messages across email, SMS, WhatsApp, and in-app notifications.
 *
 * @format
 */

// Export all types
export type {
  NotificationTemplateType,
  CommunicationChannel,
  ShipmentStatusUpdateVariables,
  DeliveryConfirmationVariables,
  WelcomeMessageVariables,
  PasswordResetVariables,
  ShipmentCreatedVariables,
  ShipmentExceptionVariables,
  TemplateVariables,
  TemplateMetadata,
  RenderOptions,
  RenderResult,
} from './types';

// Export Zod schemas
export {
  ShipmentStatusUpdateSchema,
  DeliveryConfirmationSchema,
  WelcomeMessageSchema,
  PasswordResetSchema,
  ShipmentCreatedSchema,
  ShipmentExceptionSchema,
  TemplateSchemas,
} from './types';

// Export TemplateRenderer
export { TemplateRenderer } from './renderer';
export type { ValidationResult } from './renderer';

// Export TemplateService
export { TemplateService } from './service';
