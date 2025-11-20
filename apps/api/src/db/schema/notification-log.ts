/** @format */

import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  integer,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { z } from 'zod';
import { shipment } from './shipments';
import { tenant } from './tenant';

export const notificationLog = pgTable(
  'notification_log',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    shipmentId: text('shipment_id')
      .notNull()
      .references(() => shipment.id, { onDelete: 'cascade' }),
    channel: text('channel').notNull(), // 'email', 'sms', 'whatsapp'
    status: text('status').notNull(), // 'delivered', 'out_for_delivery', 'exception'
    recipient: text('recipient').notNull(), // email address or phone number
    messageId: text('message_id'), // Provider message ID for tracking
    provider: text('provider').notNull(), // 'resend', 'zeptomail', 'twilio'
    success: boolean('success').notNull(),
    errorMessage: text('error_message'),
    retryCount: integer('retry_count').default(0).notNull(),
    sentAt: timestamp('sent_at').defaultNow().notNull(),
    tenantId: text('tenant_id').references(() => tenant.id, {
      onDelete: 'cascade',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    shipmentIdIdx: index('notification_log_shipment_id_idx').on(
      table.shipmentId
    ),
    sentAtIdx: index('notification_log_sent_at_idx').on(table.sentAt),
    tenantIdIdx: index('notification_log_tenant_id_idx').on(table.tenantId),
    channelIdx: index('notification_log_channel_idx').on(table.channel),
    successIdx: index('notification_log_success_idx').on(table.success),
  })
);

// Zod schemas for validation
export const insertNotificationLogSchema = z.object({
  shipmentId: z.string().uuid(),
  channel: z.enum(['email', 'sms', 'whatsapp']),
  status: z.enum(['delivered', 'out_for_delivery', 'exception']),
  recipient: z.string().min(1),
  messageId: z.string().optional(),
  provider: z.string().min(1),
  success: z.boolean(),
  errorMessage: z.string().optional(),
  retryCount: z.number().int().min(0).default(0),
  tenantId: z.string().uuid().optional(),
});

export const selectNotificationLogSchema = z.object({
  id: z.string().uuid(),
  shipmentId: z.string().uuid(),
  channel: z.enum(['email', 'sms', 'whatsapp']),
  status: z.enum(['delivered', 'out_for_delivery', 'exception']),
  recipient: z.string(),
  messageId: z.string().nullable(),
  provider: z.string(),
  success: z.boolean(),
  errorMessage: z.string().nullable(),
  retryCount: z.number().int(),
  sentAt: z.date(),
  tenantId: z.string().nullable(),
  createdAt: z.date(),
});

// Relations
export const notificationLogRelations = relations(
  notificationLog,
  ({ one }) => ({
    shipment: one(shipment, {
      fields: [notificationLog.shipmentId],
      references: [shipment.id],
    }),
    tenant: one(tenant, {
      fields: [notificationLog.tenantId],
      references: [tenant.id],
    }),
  })
);

// Type exports
export type NotificationLog = typeof notificationLog.$inferSelect;
export type NewNotificationLog = typeof notificationLog.$inferInsert;
