/** @format */

import {
  pgTable,
  text,
  timestamp,
  boolean,
  index,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { user } from './user';
import { tenant } from './tenant';
import { relations } from 'drizzle-orm';

export const leadStatusEnum = pgEnum('lead_status', [
  'new',
  'contacted',
  'converted',
  'failed',
]);

export const leadLifecycleEnum = pgEnum('lead_lifecycle', [
  'active', // Normal lead processing
  'completed', // Converted/Failed + grace period over
  'archived', // Moved to cold storage
  'deleted', // Marked for deletion
]);

export const lead = pgTable(
  'leads',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    destination: text('destination').notNull(),
    origin: text('origin').notNull(),
    weight: text('weight'),
    status: leadStatusEnum('status').default('new').notNull(),
    notes: text('notes'),
    tenantId: text('tenant_id').references(() => tenant.id, {
      onDelete: 'cascade',
    }),
    assignedTo: text('assigned_to').references(() => user.id, {
      onDelete: 'cascade',
    }),
    isConverted: boolean('is_converted').default(false).notNull(),
    isArchived: boolean('is_archived').default(false).notNull(),
    isDeleted: boolean('is_deleted').default(false).notNull(),
    convertedAt: timestamp('converted_at'),
    deletedAt: timestamp('deleted_at'),

    // Lifecycle management
    lifecycle: leadLifecycleEnum('lifecycle').default('active').notNull(),
    completedAt: timestamp('completed_at'),
    archivedAt: timestamp('archived_at'),
    expiresAt: timestamp('expires_at'), // When to delete
    failedAt: timestamp('failed_at'), // When lead was marked as failed
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => ({
    userIndex: index('idx_lead_user_id').on(table.userId),
    tenantIndex: index('idx_lead_tenant_id').on(table.tenantId),
    statusIndex: index('idx_lead_status').on(table.status),
    deletedIndex: index('idx_lead_deleted').on(table.isDeleted),
    archivedIndex: index('idx_lead_archived').on(table.isArchived),
    createdAtIndex: index('idx_lead_created_at').on(table.createdAt),
  })
);

export const leadsRelations = relations(lead, ({ one }) => ({
  user: one(user, {
    fields: [lead.userId],
    references: [user.id],
  }),
  tenant: one(tenant, {
    fields: [lead.tenantId],
    references: [tenant.id],
  }),
  assignedUser: one(user, {
    fields: [lead.assignedTo],
    references: [user.id],
  }),
}));

export type Lead = typeof lead.$inferSelect;
export type NewLead = typeof lead.$inferInsert;
export type LeadStatus = 'new' | 'contacted' | 'converted' | 'failed';
