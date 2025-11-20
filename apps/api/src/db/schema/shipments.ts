/** @format */

import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  pgEnum,
  json,
  integer,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { z } from 'zod';
import { user } from './user';
import { tenant } from './tenant';

// Actual shipping carriers (auto-detected by Track123 or specified for Shippo)
export const carrierEnum = pgEnum('carrier', [
  'fedex',
  'ups',
  'usps',
  'dhl',
  'china_post',
  'sf_express',
  'yunexpress',
  '4px',
  'yanwen',
  'other',
]);

export const shipmentStatusEnum = pgEnum('shipment_status', [
  'pending',
  'in_transit',
  'delivered',
  'exception',
  'cancelled',
]);

export const shipmentLifecycleEnum = pgEnum('shipment_lifecycle', [
  'active', // Normal tracking
  'completed', // Delivered + grace period over
  'archived', // Moved to cold storage
  'deleted', // Marked for deletion
]);

export const shipment = pgTable(
  'shipments',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    tenantId: text('tenant_id').references(() => tenant.id, {
      onDelete: 'cascade',
    }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    assignedTo: text('assigned_to').references(() => user.id, {
      onDelete: 'set null',
    }),
    trackingNumber: text('tracking_number').notNull().unique(),
    whitelabelCode: text('whitelabel_code').notNull().unique(),
    slug: text('slug').notNull().unique(), // URL-friendly slug for tracking

    // Actual carrier (FedEx, UPS, etc.) - auto-detected by Track123 or specified for Shippo
    carrier: carrierEnum('carrier'),

    // Which API provider is being used (set automatically based on DEFAULT_TRACKING_PROVIDER)
    trackingProvider: text('tracking_provider').notNull().default('track123'), // 'track123' or 'shippo'

    // Addresses as JSON (populated from carrier API)
    originAddress: json('origin_address').$type<{
      street?: string;
      city?: string;
      state?: string;
      zip?: string;
      country?: string;
    }>(),
    destinationAddress: json('destination_address').$type<{
      street?: string;
      city?: string;
      state?: string;
      zip?: string;
      country?: string;
    }>(),

    // Status & Tracking
    status: shipmentStatusEnum('status').default('pending').notNull(),
    currentLocation: text('current_location'),
    estimatedDelivery: timestamp('estimated_delivery'),
    actualDelivery: timestamp('actual_delivery'),

    // Tracking History & Webhooks
    trackingEvents: json('tracking_events')
      .$type<
        Array<{
          timestamp: string;
          status: string;
          description: string;
          location?: string;
          carrier: string;
        }>
      >()
      .default([]),
    webhookData: json('webhook_data').$type<Record<string, any>>(),
    lastTracked: timestamp('last_tracked'),

    // Customer notification fields
    customerName: text('customer_name'),
    customerEmail: text('customer_email'),
    customerPhone: text('customer_phone'),
    customerWhatsApp: text('customer_whatsapp'),
    notificationPreferences: json('notification_preferences').$type<{
      email: boolean;
      sms: boolean;
      whatsapp: boolean;
    }>(),

    // Notification tracking
    lastNotificationSent: timestamp('last_notification_sent'),
    notificationCount: integer('notification_count').default(0).notNull(),

    // Metadata
    metadata: json('metadata').$type<Record<string, any>>(),
    accessCount: integer('access_count').default(0).notNull(),
    isActive: boolean('is_active').default(true).notNull(),

    // Lifecycle management
    lifecycle: shipmentLifecycleEnum('lifecycle').default('active').notNull(),
    completedAt: timestamp('completed_at'),
    archivedAt: timestamp('archived_at'),
    expiresAt: timestamp('expires_at'), // When to delete

    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => ({
    tenantIdx: index('shipment_tenant_idx').on(table.tenantId),
    userIdx: index('shipment_user_idx').on(table.userId),
    assignedToIdx: index('shipment_assigned_to_idx').on(table.assignedTo),
    trackingNumberIdx: index('shipment_tracking_number_idx').on(
      table.trackingNumber
    ),
    whitelabelCodeIdx: index('shipment_whitelabel_code_idx').on(
      table.whitelabelCode
    ),
    slugIdx: index('shipment_slug_idx').on(table.slug),
    carrierIdx: index('shipment_carrier_idx').on(table.carrier),
    statusIdx: index('shipment_status_idx').on(table.status),
    customerEmailIdx: index('shipment_customer_email_idx').on(
      table.customerEmail
    ),
    customerPhoneIdx: index('shipment_customer_phone_idx').on(
      table.customerPhone
    ),
    lastNotificationSentIdx: index('shipment_last_notification_sent_idx').on(
      table.lastNotificationSent
    ),
    createdAtIdx: index('shipment_created_at_idx').on(table.createdAt),
  })
);

// Zod schemas
export const addressSchema = z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  zip: z.string().min(1),
  country: z.string().min(1),
});

export const trackingEventSchema = z.object({
  timestamp: z.string(),
  status: z.string(),
  description: z.string(),
  location: z.string().optional(),
  carrier: z.string(),
});

export const insertShipmentSchema = z.object({
  trackingNumber: z.string().min(1),
  // Carrier is optional - Track123 auto-detects it, Shippo may require it
  carrier: z
    .enum([
      'fedex',
      'ups',
      'usps',
      'dhl',
      'china_post',
      'sf_express',
      'yunexpress',
      '4px',
      'yanwen',
      'other',
    ])
    .optional(),
});

export const updateShipmentSchema = insertShipmentSchema.partial();

// Relations
export const shipmentRelations = relations(shipment, ({ one }) => ({
  user: one(user, {
    fields: [shipment.userId],
    references: [user.id],
  }),
  tenant: one(tenant, {
    fields: [shipment.tenantId],
    references: [tenant.id],
  }),
  assignedUser: one(user, {
    fields: [shipment.assignedTo],
    references: [user.id],
  }),
}));

// Type exports
export type Shipment = typeof shipment.$inferSelect;
export type NewShipment = typeof shipment.$inferInsert;
export type UpdateShipment = z.infer<typeof updateShipmentSchema>;
export type Address = z.infer<typeof addressSchema>;
export type TrackingEvent = z.infer<typeof trackingEventSchema>;
export type ShipmentStatus =
  | 'pending'
  | 'in_transit'
  | 'delivered'
  | 'exception'
  | 'cancelled';
export type Carrier =
  | 'fedex'
  | 'ups'
  | 'usps'
  | 'dhl'
  | 'china_post'
  | 'sf_express'
  | 'yunexpress'
  | '4px'
  | 'yanwen'
  | 'other';
export type TrackingProvider = 'track123' | 'shippo';
