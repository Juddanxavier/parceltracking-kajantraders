/** @format */

/**
 * Database callback implementation for the notification plugin
 *
 * This module provides the database persistence layer for the @workspace/notifications
 * plugin, enabling automatic saving of notifications to the database when they are sent.
 */

import type { Notification } from '@workspace/notifications';
import { db } from '../db';
import {
  notification as notificationTable,
  type NewNotification,
} from '../db/schema/notifications';
import { logger } from '../utils/logger';

/**
 * Database save callback function for notifications
 *
 * This function is called by the notification store whenever a notification is sent.
 * It persists the notification to the database using Drizzle ORM.
 *
 * Error handling:
 * - Errors are logged but re-thrown to allow the store to handle them gracefully
 * - The store will continue with WebSocket delivery even if database save fails
 * - This ensures notifications are delivered in real-time even during database issues
 *
 * @param notification - The notification to save to the database
 * @throws Error if database save fails (caught and logged by the store)
 */
export async function saveNotificationToDatabase(
  notification: Notification
): Promise<void> {
  try {
    // Validate that userId is present (required for database)
    if (!notification.userId) {
      logger.warn('Notification missing userId, skipping database save', {
        notificationId: notification.id,
        type: notification.type,
      });
      return;
    }

    const newNotification: NewNotification = {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      data: notification.data || null,
      userId: notification.userId,
      tenantId: notification.tenantId || null,
      isRead: false,
    };

    await db.insert(notificationTable).values(newNotification);

    logger.info('Notification saved to database', {
      notificationId: notification.id,
      userId: notification.userId,
      type: notification.type,
    });
  } catch (error) {
    logger.error('Failed to save notification to database', {
      notificationId: notification.id,
      userId: notification.userId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    // Re-throw to let the store handle it gracefully
    throw error;
  }
}
