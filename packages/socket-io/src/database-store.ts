/** @format */

import type { Notification, NotificationStore } from './types';

export interface DatabaseStoreOptions {
  // Database operations - these should be provided by the consuming app
  saveNotification: (notification: Notification) => Promise<void>;
  markAsRead: (userId: string, notificationId: string) => Promise<void>;
  markAllAsRead: (userId: string) => Promise<void>;
  getUnreadCount: (userId: string) => Promise<number>;
  getNotifications: (
    userId: string,
    options?: {
      page?: number;
      limit?: number;
      unreadOnly?: boolean;
    }
  ) => Promise<{
    notifications: Notification[];
    total: number;
    unreadCount: number;
  }>;
}

export class DatabaseNotificationStore implements NotificationStore {
  private operations: DatabaseStoreOptions;

  constructor(operations: DatabaseStoreOptions) {
    this.operations = operations;
  }

  async saveNotification(notification: Notification): Promise<void> {
    return this.operations.saveNotification(notification);
  }

  async markAsRead(userId: string, notificationId: string): Promise<void> {
    return this.operations.markAsRead(userId, notificationId);
  }

  async markAllAsRead(userId: string): Promise<void> {
    return this.operations.markAllAsRead(userId);
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.operations.getUnreadCount(userId);
  }

  async getNotifications(
    userId: string,
    options?: {
      page?: number;
      limit?: number;
      unreadOnly?: boolean;
    }
  ): Promise<{
    notifications: Notification[];
    total: number;
    unreadCount: number;
  }> {
    return this.operations.getNotifications(userId, options);
  }
}
