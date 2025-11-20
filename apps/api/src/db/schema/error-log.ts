/** @format */

import {
  pgTable,
  text,
  timestamp,
  jsonb,
  integer,
  boolean,
} from 'drizzle-orm/pg-core';
import { z } from 'zod';

export const errorLog = pgTable('error_log', {
  id: text('id').primaryKey().default('gen_random_uuid()'),
  correlationId: text('correlation_id').notNull(),
  errorCode: text('error_code').notNull(),
  errorMessage: text('error_message').notNull(),
  errorDetails: jsonb('error_details'),
  stackTrace: text('stack_trace'),
  userId: text('user_id'),
  tenantId: text('tenant_id'),
  endpoint: text('endpoint'),
  method: text('method'),
  requestBody: jsonb('request_body'),
  userAgent: text('user_agent'),
  ipAddress: text('ip_address'),
  statusCode: integer('status_code'),
  resolved: boolean('resolved').default(false),
  resolvedAt: timestamp('resolved_at'),
  resolvedBy: text('resolved_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Types
export type ErrorLog = typeof errorLog.$inferSelect;
export type NewErrorLog = typeof errorLog.$inferInsert;
export type UpdateErrorLog = Partial<NewErrorLog>;

// Validation schemas
export const createErrorLogSchema = z.object({
  correlationId: z.string(),
  errorCode: z.string(),
  errorMessage: z.string(),
  errorDetails: z.any().optional(),
  stackTrace: z.string().optional(),
  userId: z.string().optional(),
  tenantId: z.string().optional(),
  endpoint: z.string().optional(),
  method: z.string().optional(),
  requestBody: z.any().optional(),
  userAgent: z.string().optional(),
  ipAddress: z.string().optional(),
  statusCode: z.number().optional(),
});

export const updateErrorLogSchema = z.object({
  resolved: z.boolean().optional(),
  resolvedBy: z.string().optional(),
  resolvedAt: z.date().optional(),
});
