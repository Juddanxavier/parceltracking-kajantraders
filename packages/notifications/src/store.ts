/** @format */

import type { Notification, NotificationStore } from './types';

export class InMemoryNotificationStore implements NotificationStore {
  private connections = new Map<string, any>();
  private userTenants = new Map<string, string>();
  private dbSaveCallback?: (notification: Notification) => Promise<void>;

  constructor(dbSaveCallback?: (notification: Notification) => Promise<void>) {
    this.dbSaveCallback = dbSaveCallback;
  }

  subscribe(userId: string, ws: any, tenantId?: string): void {
    this.connections.set(userId, ws);
    if (tenantId) {
      this.userTenants.set(userId, tenantId);
    }
  }

  unsubscribe(userId: string): void {
    this.connections.delete(userId);
    this.userTenants.delete(userId);
  }

  async send(notification: Notification): Promise<void> {
    // Save to database if callback is provided
    if (this.dbSaveCallback) {
      try {
        await this.dbSaveCallback(notification);
      } catch (error) {
        // Log error but continue with WebSocket delivery
        console.error('Failed to save notification to database:', error);
      }
    }

    // Send to all connected users
    for (const [userId, ws] of this.connections) {
      try {
        ws.send(
          JSON.stringify({
            event: 'notification',
            data: notification,
          })
        );
      } catch (error) {
        // Failed to send notification to user - remove connection
        console.error(`Failed to send notification to user ${userId}:`, error);
        this.unsubscribe(userId);
      }
    }
  }

  async sendToUser(userId: string, notification: Notification): Promise<void> {
    // Save to database if callback is provided
    if (this.dbSaveCallback) {
      try {
        await this.dbSaveCallback(notification);
      } catch (error) {
        // Log error but continue with WebSocket delivery
        console.error('Failed to save notification to database:', error);
      }
    }

    const ws = this.connections.get(userId);
    if (ws) {
      try {
        ws.send(
          JSON.stringify({
            event: 'notification',
            data: notification,
          })
        );
      } catch (error) {
        // Failed to send notification to user - remove connection
        console.error(`Failed to send notification to user ${userId}:`, error);
        this.unsubscribe(userId);
      }
    }
  }

  async sendToTenant(
    tenantId: string,
    notification: Notification
  ): Promise<void> {
    // Save to database if callback is provided
    if (this.dbSaveCallback) {
      try {
        await this.dbSaveCallback(notification);
      } catch (error) {
        // Log error but continue with WebSocket delivery
        console.error('Failed to save notification to database:', error);
      }
    }

    for (const [userId, userTenantId] of this.userTenants) {
      if (userTenantId === tenantId) {
        const ws = this.connections.get(userId);
        if (ws) {
          try {
            ws.send(
              JSON.stringify({
                event: 'notification',
                data: notification,
              })
            );
          } catch (error) {
            // Failed to send notification to user - remove connection
            console.error(
              `Failed to send notification to user ${userId}:`,
              error
            );
            this.unsubscribe(userId);
          }
        }
      }
    }
  }

  getConnectedUsers(): string[] {
    return Array.from(this.connections.keys());
  }

  isUserConnected(userId: string): boolean {
    return this.connections.has(userId);
  }
}
