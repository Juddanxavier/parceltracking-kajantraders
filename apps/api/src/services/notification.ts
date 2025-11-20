/** @format */

import type { NotificationSocketServer } from '@workspace/socket-io/dist/server-only';
import type { Notification } from '@workspace/socket-io/dist/types';
import { nanoid } from 'nanoid';
import { logger } from '../utils/logger';

/**
 * NotificationService provides helper methods for sending notifications
 * through the WebSocket notification system.
 *
 * This service handles:
 * - Sending notifications to specific users
 * - Sending notifications to all users in a tenant
 * - Broadcasting notifications to all connected users
 * - Automatic ID generation and timestamping
 * - Error handling and logging
 *
 * @example
 * // Initialize the service
 * import { createNotificationService } from './services/notification';
 * const notificationService = createNotificationService(notificationServer);
 *
 * @example
 * // Send notification to a user
 * await notificationService.sendToUser('user-123', {
 *   type: 'success',
 *   title: 'Order Confirmed',
 *   message: 'Your order has been confirmed.',
 * });
 *
 * @example
 * // Send notification with custom data
 * await notificationService.sendToUser('user-123', {
 *   type: 'info',
 *   title: 'Shipment Update',
 *   message: 'Your package is out for delivery',
 *   data: {
 *     shipmentId: 'ship-789',
 *     trackingNumber: 'TRK123456789',
 *   },
 * });
 *
 * @example
 * // Notify all users in a tenant
 * await notificationService.sendToTenant('tenant-abc', {
 *   type: 'warning',
 *   title: 'Maintenance Notice',
 *   message: 'Scheduled maintenance tonight at 2 AM.',
 * });
 *
 * @example
 * // Broadcast to all users
 * await notificationService.broadcast({
 *   type: 'info',
 *   title: 'New Feature',
 *   message: 'Check out our new analytics dashboard!',
 * });
 *
 * @example
 * // Error handling
 * try {
 *   await notificationService.sendToUser('user-123', {
 *     type: 'error',
 *     title: 'Payment Failed',
 *     message: 'Unable to process payment.',
 *   });
 * } catch (error) {
 *   console.error('Failed to send notification:', error);
 *   // Handle error appropriately
 * }
 */
export class NotificationService {
  private notificationServer: NotificationSocketServer;

  constructor(notificationServer: NotificationSocketServer) {
    this.notificationServer = notificationServer;
  }

  /**
   * Send notification to a specific user
   * @param userId - The ID of the user to send the notification to
   * @param notification - The notification data (without id and timestamp)
   */
  async sendToUser(
    userId: string,
    notification: Omit<Notification, 'id' | 'timestamp' | 'userId'>
  ): Promise<void> {
    try {
      const fullNotification: Notification = {
        ...notification,
        id: nanoid(),
        timestamp: Date.now(),
        userId,
      };

      await this.notificationServer.sendToUser(userId, fullNotification);

      logger.info('Notification sent to user', {
        userId,
        notificationId: fullNotification.id,
        type: fullNotification.type,
      });
    } catch (error) {
      logger.error('Failed to send notification to user', {
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Send notification to all users in a tenant
   * @param tenantId - The ID of the tenant
   * @param notification - The notification data (without id, timestamp, and userId)
   * Note: The notification will be sent to each user in the tenant with their userId
   */
  async sendToTenant(
    tenantId: string,
    notification: Omit<Notification, 'id' | 'timestamp' | 'userId'>
  ): Promise<void> {
    try {
      // Create a base notification with a placeholder userId
      // The sendToTenant method will create individual notifications for each user
      const baseNotification: Notification = {
        ...notification,
        id: nanoid(),
        timestamp: Date.now(),
        userId: '', // Placeholder - will be replaced by sendToTenant for each user
        tenantId,
      };

      await this.notificationServer.sendToTenant(tenantId, baseNotification);

      logger.info('Notification sent to tenant', {
        tenantId,
        notificationId: baseNotification.id,
        type: baseNotification.type,
      });
    } catch (error) {
      logger.error('Failed to send notification to tenant', {
        tenantId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Broadcast notification to all connected users
   * @param notification - The notification data (without id, timestamp, and userId)
   * Note: The notification will be sent to all connected users with their userId
   */
  async broadcast(
    notification: Omit<Notification, 'id' | 'timestamp' | 'userId'>
  ): Promise<void> {
    try {
      // Create a base notification with a placeholder userId
      // The broadcast method will create individual notifications for each user
      const baseNotification: Notification = {
        ...notification,
        id: nanoid(),
        timestamp: Date.now(),
        userId: '', // Placeholder - will be replaced by broadcast for each user
      };

      await this.notificationServer.broadcast(baseNotification);

      logger.info('Notification broadcast to all users', {
        notificationId: baseNotification.id,
        type: baseNotification.type,
      });
    } catch (error) {
      logger.error('Failed to broadcast notification', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Get connection status and connected users
   */
  async getStatus(): Promise<{
    connectedUsers: number;
    totalSockets: number;
    tenants: number;
    userSockets: string[];
  }> {
    try {
      const stats = this.notificationServer.getStats();
      return {
        connectedUsers: stats.connectedUsers,
        totalSockets: stats.totalSockets,
        tenants: stats.tenants,
        userSockets: stats.userSockets,
      };
    } catch (error) {
      logger.error('Failed to get notification status', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }
}

/**
 * Factory function to create a NotificationService instance
 * @param notificationServer - The NotificationSocketServer instance
 */
export function createNotificationService(
  notificationServer: NotificationSocketServer
): NotificationService {
  return new NotificationService(notificationServer);
}
