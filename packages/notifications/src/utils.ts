/** @format */

import type { Notification } from './types';

export const createNotification = (
  type: Notification['type'],
  title: string,
  message: string,
  options: Partial<Notification> = {}
): Notification => ({
  id: crypto.randomUUID(),
  type,
  title,
  message,
  timestamp: Date.now(),
  ...options,
});

export const createInfoNotification = (
  title: string,
  message: string,
  options?: Partial<Notification>
) => createNotification('info', title, message, options);

export const createSuccessNotification = (
  title: string,
  message: string,
  options?: Partial<Notification>
) => createNotification('success', title, message, options);

export const createWarningNotification = (
  title: string,
  message: string,
  options?: Partial<Notification>
) => createNotification('warning', title, message, options);

export const createErrorNotification = (
  title: string,
  message: string,
  options?: Partial<Notification>
) => createNotification('error', title, message, options);
