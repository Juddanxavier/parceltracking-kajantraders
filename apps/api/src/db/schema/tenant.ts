/** @format */

import {
  pgTable,
  text,
  timestamp,
  boolean,
  varchar,
  index,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { z } from 'zod';
import { user } from './user';
import { lead } from './leads';

export const tenant = pgTable(
  'tenant',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    code: varchar('code', { length: 10 }).notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => ({
    codeIdx: index('tenant_code_idx').on(table.code),
    activeIdx: index('tenant_active_idx').on(table.isActive),
  })
);

// Zod schemas for validation
export const insertTenantSchema = z.object({
  code: z.string().min(1).max(10),
  name: z.string().min(1),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const selectTenantSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const updateTenantSchema = insertTenantSchema.partial();

// Relations
export const tenantRelations = relations(tenant, ({ many }) => ({
  users: many(user),
  leads: many(lead),
}));

// Type exports
export type Tenant = typeof tenant.$inferSelect;
export type NewTenant = typeof tenant.$inferInsert;
export type UpdateTenant = z.infer<typeof updateTenantSchema>;
