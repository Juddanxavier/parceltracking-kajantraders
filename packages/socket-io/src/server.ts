/** @format */

import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { logger } from './utils/logger';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  InterServerEvents,
  SocketData,
  Notification,
  NotificationStore,
} from './types';

export interface SocketServerOptions {
  cors?: {
    origin: string | string[];
    credentials?: boolean;
  };
  store?: NotificationStore;
}

export class NotificationSocketServer {
  private io: SocketIOServer<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >;
  private userSockets = new Map<string, Set<string>>(); // userId -> Set of socket IDs
  private tenantUsers = new Map<string, Set<string>>(); // tenantId -> Set of user IDs
  private store?: NotificationStore;

  constructor(httpServer: HttpServer, options: SocketServerOptions = {}) {
    this.io = new SocketIOServer(httpServer, {
      cors: options.cors || {
        origin: ['http://localhost:3000', 'http://localhost:3001'],
        credentials: true,
      },
    });

    this.store = options.store;
    this.setupEventHandlers();
  }

  private setupEventHandlers() {
    this.io.on('connection', (socket) => {
      logger.debug(`Socket connected: ${socket.id}`);

      socket.on('join', async ({ userId, tenantId }) => {
        try {
          // Store user data in socket
          socket.data.userId = userId;
          socket.data.tenantId = tenantId;

          // Track user sockets
          if (!this.userSockets.has(userId)) {
            this.userSockets.set(userId, new Set());
          }
          this.userSockets.get(userId)!.add(socket.id);

          // Track tenant users
          if (tenantId) {
            if (!this.tenantUsers.has(tenantId)) {
              this.tenantUsers.set(tenantId, new Set());
            }
            this.tenantUsers.get(tenantId)!.add(userId);
          }

          // Join user-specific room
          socket.join(`user:${userId}`);
          if (tenantId) {
            socket.join(`tenant:${tenantId}`);
          }

          socket.emit('connected', { userId, tenantId });
          logger.debug(
            `User ${userId} joined${tenantId ? ` (tenant: ${tenantId})` : ''}`
          );
        } catch (error) {
          logger.error('Error handling join event', error);
          socket.emit('error', { message: 'Failed to join' });
        }
      });

      socket.on('leave', ({ userId }) => {
        this.handleUserLeave(socket, userId);
      });

      socket.on('markAsRead', async ({ notificationId }) => {
        try {
          const userId = socket.data.userId;
          if (!userId) {
            socket.emit('error', { message: 'User not authenticated' });
            return;
          }

          if (this.store) {
            await this.store.markAsRead(userId, notificationId);
          }
        } catch (error) {
          logger.error('Error marking notification as read', error);
          socket.emit('error', { message: 'Failed to mark as read' });
        }
      });

      socket.on('markAllAsRead', async () => {
        try {
          const userId = socket.data.userId;
          if (!userId) {
            socket.emit('error', { message: 'User not authenticated' });
            return;
          }

          if (this.store) {
            await this.store.markAllAsRead(userId);
          }
        } catch (error) {
          logger.error('Error marking all notifications as read', error);
          socket.emit('error', { message: 'Failed to mark all as read' });
        }
      });

      socket.on('disconnect', () => {
        const userId = socket.data.userId;
        if (userId) {
          this.handleUserLeave(socket, userId);
        }
        logger.debug(`Socket disconnected: ${socket.id}`);
      });
    });
  }

  private handleUserLeave(socket: any, userId: string) {
    // Remove socket from user tracking
    const userSocketSet = this.userSockets.get(userId);
    if (userSocketSet) {
      userSocketSet.delete(socket.id);
      if (userSocketSet.size === 0) {
        this.userSockets.delete(userId);
      }
    }

    // Remove from tenant tracking if no more sockets
    const tenantId = socket.data.tenantId;
    if (tenantId && (!userSocketSet || userSocketSet.size === 0)) {
      const tenantUserSet = this.tenantUsers.get(tenantId);
      if (tenantUserSet) {
        tenantUserSet.delete(userId);
        if (tenantUserSet.size === 0) {
          this.tenantUsers.delete(tenantId);
        }
      }
    }

    socket.leave(`user:${userId}`);
    if (tenantId) {
      socket.leave(`tenant:${tenantId}`);
    }

    socket.emit('disconnected', { userId });
  }

  // Send notification to specific user
  async sendToUser(userId: string, notification: Notification): Promise<void> {
    try {
      // Save to database if store is available
      if (this.store) {
        await this.store.saveNotification(notification);
      }

      // Send to all user's connected sockets
      this.io.to(`user:${userId}`).emit('notification', notification);
      logger.debug(
        `Notification sent to user ${userId}: ${notification.title}`
      );
    } catch (error) {
      logger.error('Error sending notification to user', error);
    }
  }

  // Send notification to all users in a tenant
  async sendToTenant(
    tenantId: string,
    notification: Notification
  ): Promise<void> {
    try {
      // Get all users in the tenant
      const tenantUserSet = this.tenantUsers.get(tenantId);
      if (!tenantUserSet || tenantUserSet.size === 0) {
        logger.debug(`No users connected for tenant ${tenantId}`);
        return;
      }

      // Send to each user in the tenant
      for (const userId of tenantUserSet) {
        const userNotification = { ...notification, userId };
        await this.sendToUser(userId, userNotification);
      }

      logger.debug(
        `Notification sent to tenant ${tenantId} (${tenantUserSet.size} users)`
      );
    } catch (error) {
      logger.error('Error sending notification to tenant', error);
    }
  }

  // Send notification to all connected users
  async broadcast(notification: Notification): Promise<void> {
    try {
      // Save to database for all connected users
      if (this.store) {
        for (const userId of this.userSockets.keys()) {
          const userNotification = { ...notification, userId };
          await this.store.saveNotification(userNotification);
        }
      }

      // Broadcast to all connected sockets
      this.io.emit('notification', notification);
      logger.debug(
        `Notification broadcasted to all users: ${notification.title}`
      );
    } catch (error) {
      logger.error('Error broadcasting notification', error);
    }
  }

  // Get connection stats
  getStats() {
    return {
      connectedUsers: this.userSockets.size,
      totalSockets: this.io.sockets.sockets.size,
      tenants: this.tenantUsers.size,
      userSockets: Array.from(this.userSockets.keys()),
      tenantUsers: Object.fromEntries(
        Array.from(this.tenantUsers.entries()).map(([tenantId, users]) => [
          tenantId,
          Array.from(users),
        ])
      ),
    };
  }

  // Get the Socket.IO server instance
  getServer() {
    return this.io;
  }
}
