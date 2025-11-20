/** @format */

/**
 * API Client for type-safe API calls using Eden Treaty
 *
 * This module provides:
 * - Type-safe API client (api)
 * - Notification helper functions (notificationHelpers)
 * - Re-exported notification types
 *
 * @module @workspace/api-client
 *
 * @example
 * // Import the API client
 * import { api, notificationHelpers } from '@workspace/api-client';
 *
 * @example
 * // Make type-safe API calls
 * const response = await api.users.index.get();
 *
 * @example
 * // Send notifications
 * await notificationHelpers.sendToUser('user-123', {
 *   type: 'success',
 *   title: 'Welcome',
 *   message: 'Welcome to our platform!',
 * });
 */

import { treaty } from '@elysiajs/eden';
import type { App } from '../../apps/api/src';
import { nanoid } from 'nanoid';

// Re-export notification types from @workspace/notifications
export type { Notification, NotificationEvent } from '@workspace/notifications';

/**
 * WebSocket Message Format Documentation
 *
 * The notification system uses WebSocket for real-time communication.
 * Below are the message formats for client-server communication.
 *
 * CLIENT TO SERVER MESSAGES:
 *
 * Subscribe to notifications:
 * {
 *   event: 'subscribe',
 *   data: {
 *     userId: 'user-123',
 *     tenantId: 'tenant-abc' // optional
 *   }
 * }
 *
 * Unsubscribe from notifications:
 * {
 *   event: 'unsubscribe',
 *   data: {
 *     userId: 'user-123'
 *   }
 * }
 *
 * SERVER TO CLIENT MESSAGES:
 *
 * Notification received:
 * {
 *   event: 'notification',
 *   data: {
 *     id: 'notif-xyz',
 *     type: 'success' | 'info' | 'warning' | 'error',
 *     title: 'Notification Title',
 *     message: 'Notification message content',
 *     timestamp: 1704067200000,
 *     userId: 'user-123',
 *     tenantId: 'tenant-abc', // optional
 *     data: { // optional custom data
 *       key: 'value',
 *       // ... any custom fields
 *     }
 *   }
 * }
 *
 * Subscription confirmed:
 * {
 *   event: 'subscribed',
 *   data: {
 *     userId: 'user-123',
 *     tenantId: 'tenant-abc'
 *   }
 * }
 *
 * Unsubscription confirmed:
 * {
 *   event: 'unsubscribed',
 *   data: {
 *     userId: 'user-123'
 *   }
 * }
 *
 * @example
 * // Example WebSocket usage (handled automatically by useNotifications hook)
 * const ws = new WebSocket('ws://localhost:8000/notifications');
 *
 * ws.onopen = () => {
 *   // Subscribe to notifications
 *   ws.send(JSON.stringify({
 *     event: 'subscribe',
 *     data: { userId: 'user-123', tenantId: 'tenant-abc' }
 *   }));
 * };
 *
 * ws.onmessage = (event) => {
 *   const message = JSON.parse(event.data);
 *   if (message.event === 'notification') {
 *     console.log('Received notification:', message.data);
 *   }
 * };
 */

// Get the base URL for API calls
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    // In browser, use environment variable or fallback
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  }
  // Server-side, use environment variable or fallback
  return (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:8000'
  );
};

// Eden Treaty API client (type-safe)
export const api = treaty<App>(getApiBaseUrl(), {
  fetch: {
    credentials: 'include',
  },
});

/**
 * Notification helper functions for sending notifications
 * These helpers provide a convenient API for sending notifications to users and tenants
 *
 * @example
 * // Send a success notification to a user
 * await notificationHelpers.sendToUser('user-123', {
 *   type: 'success',
 *   title: 'Order Confirmed',
 *   message: 'Your order has been confirmed and is being processed.',
 * });
 *
 * @example
 * // Send notification with custom data
 * await notificationHelpers.sendToUser('user-123', {
 *   type: 'info',
 *   title: 'Shipment Update',
 *   message: 'Your package is out for delivery',
 *   data: {
 *     shipmentId: 'ship-789',
 *     trackingNumber: 'TRK123456789',
 *     estimatedDelivery: '2024-01-15T18:00:00Z',
 *   },
 * });
 *
 * @example
 * // Notify all users in a tenant
 * await notificationHelpers.sendToTenant('tenant-abc', {
 *   type: 'warning',
 *   title: 'Scheduled Maintenance',
 *   message: 'System maintenance scheduled for tonight at 2 AM EST.',
 * });
 *
 * @example
 * // Broadcast to all connected users
 * await notificationHelpers.broadcast({
 *   type: 'info',
 *   title: 'New Feature Available',
 *   message: 'Check out our new analytics dashboard!',
 * });
 */
export const notificationHelpers = {
  /**
   * Send notification to a specific user
   *
   * @param userId - The ID of the user to send the notification to
   * @param notification - The notification data (id and timestamp will be auto-generated)
   * @returns Promise that resolves when the notification is sent
   *
   * @example
   * // Send a simple notification
   * await notificationHelpers.sendToUser('user-123', {
   *   type: 'success',
   *   title: 'Payment Processed',
   *   message: 'Your payment of $99.99 was processed successfully.',
   * });
   *
   * @example
   * // Send notification with custom data payload
   * await notificationHelpers.sendToUser('user-123', {
   *   type: 'info',
   *   title: 'New Message',
   *   message: 'You have a new message from John Doe',
   *   data: {
   *     messageId: 'msg-456',
   *     senderId: 'user-789',
   *     senderName: 'John Doe',
   *     conversationId: 'conv-123',
   *   },
   * });
   *
   * @example
   * // Error handling
   * try {
   *   await notificationHelpers.sendToUser('user-123', {
   *     type: 'error',
   *     title: 'Upload Failed',
   *     message: 'Unable to upload file. Please try again.',
   *   });
   * } catch (error) {
   *   console.error('Failed to send notification:', error);
   * }
   */
  async sendToUser(
    userId: string,
    notification: {
      type: 'info' | 'success' | 'warning' | 'error';
      title: string;
      message: string;
      data?: Record<string, any>;
    }
  ) {
    const fullNotification = {
      id: nanoid(),
      timestamp: Date.now(),
      userId,
      ...notification,
    };

    // Note: This is a placeholder for the actual API endpoint
    // The actual implementation will depend on the backend API structure
    // For now, we'll use the notifications endpoint
    return api.notifications.index.post(fullNotification as any);
  },

  /**
   * Send notification to all users in a tenant
   *
   * @param tenantId - The ID of the tenant to send the notification to
   * @param notification - The notification data (id and timestamp will be auto-generated)
   * @returns Promise that resolves when the notification is sent
   *
   * @example
   * // Notify all users in a tenant about maintenance
   * await notificationHelpers.sendToTenant('tenant-abc', {
   *   type: 'warning',
   *   title: 'Scheduled Maintenance',
   *   message: 'System maintenance scheduled for tonight at 2 AM EST.',
   *   data: {
   *     maintenanceStart: '2024-01-15T02:00:00Z',
   *     maintenanceEnd: '2024-01-15T04:00:00Z',
   *     affectedServices: ['api', 'dashboard'],
   *   },
   * });
   *
   * @example
   * // Notify tenant about a new feature
   * await notificationHelpers.sendToTenant('tenant-abc', {
   *   type: 'info',
   *   title: 'New Feature Available',
   *   message: 'Your team now has access to advanced analytics.',
   * });
   */
  async sendToTenant(
    tenantId: string,
    notification: {
      type: 'info' | 'success' | 'warning' | 'error';
      title: string;
      message: string;
      data?: Record<string, any>;
    }
  ) {
    const fullNotification = {
      id: nanoid(),
      timestamp: Date.now(),
      tenantId,
      ...notification,
    };

    // Note: This is a placeholder for the actual API endpoint
    // The actual implementation will depend on the backend API structure
    return api.notifications.index.post(fullNotification as any);
  },

  /**
   * Broadcast notification to all connected users
   *
   * @param notification - The notification data (id and timestamp will be auto-generated)
   * @returns Promise that resolves when the notification is sent
   *
   * @example
   * // Broadcast a system-wide announcement
   * await notificationHelpers.broadcast({
   *   type: 'info',
   *   title: 'System Announcement',
   *   message: 'New features are now available. Check them out!',
   *   data: {
   *     features: ['analytics', 'reporting', 'exports'],
   *     learnMoreUrl: '/features',
   *   },
   * });
   *
   * @example
   * // Broadcast urgent system alert
   * await notificationHelpers.broadcast({
   *   type: 'warning',
   *   title: 'System Alert',
   *   message: 'We are experiencing high traffic. Some features may be slower than usual.',
   * });
   */
  async broadcast(notification: {
    type: 'info' | 'success' | 'warning' | 'error';
    title: string;
    message: string;
    data?: Record<string, any>;
  }) {
    const fullNotification = {
      id: nanoid(),
      timestamp: Date.now(),
      ...notification,
    };

    // Note: This is a placeholder for the actual API endpoint
    // The actual implementation will depend on the backend API structure
    return api.notifications.index.post(fullNotification as any);
  },

  /**
   * Get notification status and connection information
   *
   * @returns Promise that resolves with notification server status
   *
   * @example
   * // Check notification server status
   * const status = await notificationHelpers.getStatus();
   * console.log('Connected users:', status.connectedUsers);
   * console.log('Total sockets:', status.totalSockets);
   */
  async getStatus() {
    return api.notifications.index.get();
  },
};
