/** @format */

import { z } from 'zod';

// Base validation schemas
export const idSchema = z.string().uuid('Invalid UUID format');
export const emailSchema = z.string().email('Invalid email format');
export const phoneSchema = z
  .string()
  .regex(/^\+?[\d\s\-\(\)]+$/, 'Invalid phone number format')
  .min(10, 'Phone number must be at least 10 digits')
  .max(20, 'Phone number must be less than 20 characters');

// Enhanced Lead validation schemas
export const leadStatusSchema = z.enum(
  ['new', 'contacted', 'converted', 'failed'],
  {
    errorMap: () => ({
      message: 'Status must be one of: new, contacted, converted, failed',
    }),
  }
);

export const createLeadSchema = z.object({
  destination: z
    .string()
    .min(1, 'Destination is required')
    .max(500, 'Destination must be less than 500 characters')
    .trim(),
  origin: z
    .string()
    .min(1, 'Origin is required')
    .max(500, 'Origin must be less than 500 characters')
    .trim(),
  weight: z
    .string()
    .max(50, 'Weight must be less than 50 characters')
    .trim()
    .optional()
    .nullable(),
  notes: z
    .string()
    .max(2000, 'Notes must be less than 2000 characters')
    .trim()
    .optional()
    .nullable(),
  assignedTo: z.string().optional().nullable(),
});

export const updateLeadSchema = z.object({
  destination: z
    .string()
    .min(1, 'Destination cannot be empty')
    .max(500, 'Destination must be less than 500 characters')
    .trim()
    .optional(),
  origin: z
    .string()
    .min(1, 'Origin cannot be empty')
    .max(500, 'Origin must be less than 500 characters')
    .trim()
    .optional(),
  weight: z
    .string()
    .max(50, 'Weight must be less than 50 characters')
    .trim()
    .optional()
    .nullable(),
  notes: z
    .string()
    .max(2000, 'Notes must be less than 2000 characters')
    .trim()
    .optional()
    .nullable(),
  assignedTo: z.string().optional().nullable(),
});

export const leadStatusChangeSchema = z.object({
  status: leadStatusSchema,
});

export const leadArchiveSchema = z.object({
  archived: z.boolean({
    required_error: 'Archived status is required',
    invalid_type_error: 'Archived must be a boolean',
  }),
});

export const leadBulkOperationSchema = z.object({
  action: z.enum(['archive', 'unarchive', 'delete'], {
    errorMap: () => ({
      message: 'Action must be one of: archive, unarchive, delete',
    }),
  }),
  leadIds: z
    .array(z.string().uuid('Invalid lead ID format'))
    .min(1, 'At least one lead ID is required')
    .max(100, 'Cannot process more than 100 leads at once'),
});

// Enhanced Shipment validation schemas
export const carrierSchema = z.enum(
  [
    'fedex',
    'ups',
    'dhl',
    'usps',
    'china_post',
    'sf_express',
    'yunexpress',
    '4px',
    'yanwen',
    'other',
  ],
  {
    errorMap: () => ({
      message: 'Invalid carrier',
    }),
  }
);

export const shipmentStatusSchema = z.enum(
  ['pending', 'in_transit', 'delivered', 'exception', 'cancelled'],
  {
    errorMap: () => ({
      message:
        'Status must be one of: pending, in_transit, delivered, exception, cancelled',
    }),
  }
);

export const addressSchema = z.object({
  street: z
    .string()
    .min(1, 'Street address is required')
    .max(200, 'Street address must be less than 200 characters')
    .trim(),
  city: z
    .string()
    .min(1, 'City is required')
    .max(100, 'City must be less than 100 characters')
    .trim(),
  state: z
    .string()
    .min(1, 'State is required')
    .max(50, 'State must be less than 50 characters')
    .trim(),
  zip: z
    .string()
    .min(1, 'ZIP code is required')
    .max(20, 'ZIP code must be less than 20 characters')
    .trim(),
  country: z
    .string()
    .min(1, 'Country is required')
    .max(50, 'Country must be less than 50 characters')
    .trim(),
});

export const notificationPreferencesSchema = z.object({
  email: z.boolean().default(true),
  sms: z.boolean().default(false),
  whatsapp: z.boolean().default(false),
});

export const createShipmentSchema = z.object({
  trackingNumber: z
    .string()
    .min(1, 'Tracking number is required')
    .max(100, 'Tracking number must be less than 100 characters')
    .trim()
    .regex(/^[A-Za-z0-9\-_]+$/, 'Tracking number contains invalid characters'),
  carrier: carrierSchema.optional(), // Optional - Track123 auto-detects
  assignedTo: z.string().optional().nullable(),
  // Customer notification fields
  customerName: z
    .string()
    .min(1, 'Customer name is required')
    .max(200, 'Customer name must be less than 200 characters')
    .trim()
    .optional(),
  customerEmail: emailSchema.optional().nullable(),
  customerPhone: phoneSchema.optional().nullable(),
  customerWhatsApp: phoneSchema.optional().nullable(),
  notificationPreferences: notificationPreferencesSchema.optional(),
});

export const updateShipmentSchema = z.object({
  trackingNumber: z
    .string()
    .min(1, 'Tracking number cannot be empty')
    .max(100, 'Tracking number must be less than 100 characters')
    .trim()
    .regex(/^[A-Za-z0-9\-_]+$/, 'Tracking number contains invalid characters')
    .optional(),
  carrier: carrierSchema.optional(),
  assignedTo: z.string().optional().nullable(),
  customerName: z
    .string()
    .min(1, 'Customer name cannot be empty')
    .max(200, 'Customer name must be less than 200 characters')
    .trim()
    .optional(),
  customerEmail: emailSchema.optional().nullable(),
  customerPhone: phoneSchema.optional().nullable(),
  customerWhatsApp: phoneSchema.optional().nullable(),
  notificationPreferences: notificationPreferencesSchema.optional(),
});

// Query parameter schemas
export const paginationSchema = z.object({
  page: z
    .number()
    .int('Page must be an integer')
    .min(1, 'Page must be at least 1')
    .default(1),
  limit: z
    .number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .default(20),
});

export const leadQuerySchema = paginationSchema.extend({
  status: leadStatusSchema.optional(),
  search: z
    .string()
    .min(1, 'Search term must be at least 1 character')
    .max(100, 'Search term must be less than 100 characters')
    .trim()
    .optional(),
  sortBy: z
    .enum([
      'createdAt',
      'updatedAt',
      'destination',
      'origin',
      'weight',
      'status',
    ])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  archived: z.boolean().default(false),
});

export const shipmentQuerySchema = paginationSchema.extend({
  status: shipmentStatusSchema.optional(),
  carrier: carrierSchema.optional(),
  search: z
    .string()
    .min(1, 'Search term must be at least 1 character')
    .max(100, 'Search term must be less than 100 characters')
    .trim()
    .optional(),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'trackingNumber', 'status', 'carrier'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// User and authentication schemas
export const userRoleSchema = z.enum(['admin', 'moderator', 'user'], {
  errorMap: () => ({ message: 'Role must be one of: admin, moderator, user' }),
});

export const createUserSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be less than 100 characters')
    .trim(),
  email: emailSchema,
  role: userRoleSchema.default('user'),
  tenantId: z.string().uuid('Invalid tenant ID format').optional().nullable(),
});

export const updateUserSchema = createUserSchema.partial();

// Tenant schemas
export const tenantCodeSchema = z.enum(['IN', 'LK'], {
  errorMap: () => ({ message: 'Tenant code must be either IN or LK' }),
});

export const createTenantSchema = z.object({
  name: z
    .string()
    .min(1, 'Tenant name is required')
    .max(100, 'Tenant name must be less than 100 characters')
    .trim(),
  code: tenantCodeSchema,
  domain: z
    .string()
    .min(1, 'Domain is required')
    .max(100, 'Domain must be less than 100 characters')
    .trim()
    .regex(/^[a-zA-Z0-9\-\.]+$/, 'Invalid domain format'),
});

export const updateTenantSchema = createTenantSchema.partial();

// Communication and notification schemas
export const notificationChannelSchema = z.enum(['email', 'sms', 'whatsapp'], {
  errorMap: () => ({ message: 'Channel must be one of: email, sms, whatsapp' }),
});

export const sendNotificationSchema = z.object({
  channel: notificationChannelSchema,
  recipient: z.string().min(1, 'Recipient is required'),
  subject: z
    .string()
    .max(200, 'Subject must be less than 200 characters')
    .trim()
    .optional(),
  message: z
    .string()
    .min(1, 'Message is required')
    .max(2000, 'Message must be less than 2000 characters')
    .trim(),
  templateId: z.string().optional(),
  variables: z.record(z.any()).optional(),
});

// Error logging schemas
export const logErrorSchema = z.object({
  correlationId: z.string().min(1, 'Correlation ID is required'),
  errorCode: z.string().min(1, 'Error code is required'),
  errorMessage: z.string().min(1, 'Error message is required'),
  errorDetails: z.record(z.any()).optional(),
  stackTrace: z.string().optional(),
  userId: z.string().uuid().optional(),
  tenantId: z.string().uuid().optional(),
  endpoint: z.string().optional(),
  method: z.string().optional(),
  requestBody: z.record(z.any()).optional(),
});

// Webhook schemas
export const webhookDataSchema = z.object({
  trackingNumber: z.string().min(1, 'Tracking number is required'),
  status: z.string().min(1, 'Status is required'),
  description: z.string().optional(),
  location: z.string().optional(),
  timestamp: z.string().optional(),
  carrier: z.string().min(1, 'Carrier is required'),
});

// Export type inference helpers
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type LeadStatusChangeInput = z.infer<typeof leadStatusChangeSchema>;
export type LeadBulkOperationInput = z.infer<typeof leadBulkOperationSchema>;

export type CreateShipmentInput = z.infer<typeof createShipmentSchema>;
export type UpdateShipmentInput = z.infer<typeof updateShipmentSchema>;
export type Address = z.infer<typeof addressSchema>;
export type NotificationPreferences = z.infer<
  typeof notificationPreferencesSchema
>;

export type LeadQueryParams = z.infer<typeof leadQuerySchema>;
export type ShipmentQueryParams = z.infer<typeof shipmentQuerySchema>;

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;

export type SendNotificationInput = z.infer<typeof sendNotificationSchema>;
export type LogErrorInput = z.infer<typeof logErrorSchema>;
export type WebhookDataInput = z.infer<typeof webhookDataSchema>;
