/** @format */

import { eq } from 'drizzle-orm';
import { db } from './client.js';
import * as schema from './schema/index.js';
import { z } from 'zod';

// Validation schemas
export const tenantCodeSchema = z.enum(['IN', 'LK']);
export const idSchema = z.string().min(1);

export function ensureTenant(tenantCode: string) {
  const res = tenantCodeSchema.safeParse(tenantCode);
  if (!res.success) {
    throw new Error(`Invalid tenant code: ${tenantCode}`);
  }
  return tenantCode;
}
export function ensureId(id: string) { 
  const res = idSchema.safeParse(id);
  if (!res.success) {
    throw new Error(`Invalid ID: ${id}`);
  }
  return id;
}

export async function withTransaction<T>(fn: (tx: typeof db) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(fn);
  } catch (error) {
    console.error('Transaction failed:', error);
    throw error;
  }
}

export async function findUserById(id: string) { 
  ensureId(id);
  return await db.query.user.findFirst({
    where: eq(schema.user.id, id),
  });
}

// Simple database utilities
export async function getUserByTenant(tenantCode: string) {
  if (!ensureTenant(tenantCode)) {
    throw new Error(`Invalid tenant code: ${tenantCode}`);
  }

  return db.query.user.findMany({
    where: eq(schema.user.tenantCode, tenantCode),
  });
}

export async function getUserById(id: string) {
  return db.query.user.findFirst({
    where: eq(schema.user.id, id),
  });
}

export async function getUserByEmail(email: string) {
  const emailSchema = z.string().email();
  if (!emailSchema.safeParse(email).success) {
    throw new Error(`Invalid email format: ${email}`);
  }

  return db.query.user.findFirst({
    where: eq(schema.user.email, email),
  });
}


