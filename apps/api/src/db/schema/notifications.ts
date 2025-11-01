/** @format */

import {
  pgTable,
  text,
  timestamp,
  boolean,
  varchar,
  index,
  jsonb,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { z } from 'zod';
import { user } from './user';
import { tenant } from './tenant';

export const notification = pgTable(
  'notification',
  {
    id: text('id').primaryKey(),
    type: varchar('type', { length: 20 }).notNull(), // 'info', 'success', 'warning', 'error'
    title: text('title').notNull(),
    message: text('message').notNull(),
    data: jsonb('data'), // Additional data payload
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    tenantId: text('tenant_id').references(() => tenant.id, {
      onDelete: 'cascade',
    }),
    isRead: boolean('is_read').default(false).notNull(),
    readAt: timestamp('read_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => ({
    userIdx: index('notification_user_idx').on(table.userId),
    tenantIdx: index('notification_tenant_idx').on(table.tenantId),
    typeIdx: index('notification_type_idx').on(table.type),
    isReadIdx: index('notification_is_read_idx').on(table.isRead),
    createdAtIdx: index('notification_created_at_idx').on(table.createdAt),
  })
);

// Zod schemas for validation
export const insertNotificationSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['info', 'success', 'warning', 'error']),
  title: z.string().min(1),
  message: z.string().min(1),
  data: z.record(z.any()).optional(),
  userId: z.string(),
  tenantId: z.string().optional(),
  isRead: z.boolean().default(false),
});

export const selectNotificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  data: z.record(z.any()).nullable(),
  userId: z.string(),
  tenantId: z.string().nullable(),
  isRead: z.boolean(),
  readAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const updateNotificationSchema = z.object({
  isRead: z.boolean().optional(),
  readAt: z.date().optional(),
});

// Relations
export const notificationRelations = relations(notification, ({ one }) => ({
  user: one(user, {
    fields: [notification.userId],
    references: [user.id],
  }),
  tenant: one(tenant, {
    fields: [notification.tenantId],
    references: [tenant.id],
  }),
}));

// Type exports
export type Notification = typeof notification.$inferSelect;
export type NewNotification = typeof notification.$inferInsert;
export type UpdateNotification = z.infer<typeof updateNotificationSchema>;
