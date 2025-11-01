/** @format */

import { z } from 'zod';

export const NotificationSchema = z.object({
  id: z.string(),
  type: z.enum(['info', 'success', 'warning', 'error']),
  title: z.string(),
  message: z.string(),
  timestamp: z.number(),
  userId: z.string().optional(),
  tenantId: z.string().optional(),
  data: z.record(z.any()).optional(),
});

export type Notification = z.infer<typeof NotificationSchema>;

export const NotificationEventSchema = z.object({
  event: z.enum(['notification', 'subscribe', 'unsubscribe']),
  data: z.any().optional(),
});

export type NotificationEvent = z.infer<typeof NotificationEventSchema>;

export interface NotificationStore {
  subscribe(userId: string, ws: any): void;
  unsubscribe(userId: string): void;
  send(notification: Notification): Promise<void>;
  sendToUser(userId: string, notification: Notification): Promise<void>;
  sendToTenant(tenantId: string, notification: Notification): Promise<void>;
}
