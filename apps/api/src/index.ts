/** @format */

import { Elysia } from 'elysia';
import { openapi } from '@elysiajs/openapi';
import { cors } from '@elysiajs/cors';
import { createServer } from 'http';
import { eq, and, desc, count } from 'drizzle-orm';

import { env } from './config/environment';
import { logger } from './utils/logger';
import { db, closeDatabase, healthCheck } from './db';
import { betterAuthPlugins, OpenAPI } from './http/plugins/better-auth';
import { createLeadsRouter } from './leads/leadsRouter';
import { createShipmentsRouter } from './shipments/shipmentsRouter';
import { cleanupService, LeadLifecycleService } from './services/cleanup';
import { ShipmentLifecycleService } from './services/shipment-lifecycle';
import { notificationsRouter } from './notifications/notificationsRouter';
import { communicationsRouter } from './communications/communicationsRouter';
import { notification, type NewNotification } from './db/schema/notifications';
import {
  NotificationSocketServer,
  DatabaseNotificationStore,
} from '@workspace/socket-io/server';

// Create database notification store
const databaseStore = new DatabaseNotificationStore({
  async saveNotification(notificationData) {
    try {
      const newNotification: NewNotification = {
        id: notificationData.id,
        type: notificationData.type,
        title: notificationData.title,
        message: notificationData.message,
        data: notificationData.data || null,
        userId: notificationData.userId,
        tenantId: notificationData.tenantId || null,
        isRead: false,
      };

      await db.insert(notification).values(newNotification);
    } catch (error) {
      logger.error('Failed to save notification to database', error);
      throw error;
    }
  },

  async markAsRead(userId, notificationId) {
    try {
      await db
        .update(notification)
        .set({
          isRead: true,
          readAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(notification.id, notificationId),
            eq(notification.userId, userId)
          )
        );
    } catch (error) {
      logger.error('Failed to mark notification as read', error);
      throw error;
    }
  },

  async markAllAsRead(userId) {
    try {
      await db
        .update(notification)
        .set({
          isRead: true,
          readAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(eq(notification.userId, userId), eq(notification.isRead, false))
        );
    } catch (error) {
      logger.error('Failed to mark all notifications as read', error);
      throw error;
    }
  },

  async getUnreadCount(userId) {
    try {
      const [result] = await db
        .select({ count: count() })
        .from(notification)
        .where(
          and(eq(notification.userId, userId), eq(notification.isRead, false))
        );
      return result.count;
    } catch (error) {
      logger.error('Failed to get unread count', error);
      return 0;
    }
  },

  async getNotifications(userId, options = {}) {
    try {
      const { page = 1, limit = 20, unreadOnly = false } = options;
      const offset = (page - 1) * limit;

      const conditions = [eq(notification.userId, userId)];
      if (unreadOnly) {
        conditions.push(eq(notification.isRead, false));
      }

      const [notifications, totalCount, unreadCount] = await Promise.all([
        db
          .select()
          .from(notification)
          .where(and(...conditions))
          .orderBy(desc(notification.createdAt))
          .limit(limit)
          .offset(offset),

        db
          .select({ count: count() })
          .from(notification)
          .where(and(...conditions))
          .then((result: any) => result[0].count),

        db
          .select({ count: count() })
          .from(notification)
          .where(
            and(eq(notification.userId, userId), eq(notification.isRead, false))
          )
          .then((result: any) => result[0].count),
      ]);

      return {
        notifications: notifications.map((n: any) => ({
          id: n.id,
          type: n.type as 'info' | 'success' | 'warning' | 'error',
          title: n.title,
          message: n.message,
          timestamp: new Date(n.createdAt).getTime(),
          userId: n.userId,
          tenantId: n.tenantId || undefined,
          data: n.data || undefined,
          isRead: n.isRead,
          readAt: n.readAt?.toISOString() || null,
          createdAt: n.createdAt.toISOString(),
          updatedAt: n.updatedAt.toISOString(),
        })),
        total: totalCount,
        unreadCount,
      };
    } catch (error) {
      logger.error('Failed to get notifications', error);
      return { notifications: [], total: 0, unreadCount: 0 };
    }
  },
});

// Create HTTP server for Socket.IO
const httpServer = createServer();

// Create Socket.IO notification server
const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((origin) =>
  origin.trim()
);
const notificationServer = new NotificationSocketServer(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
  store: databaseStore,
});

const app = new Elysia()
  .use(
    openapi({
      documentation: {
        info: {
          title: 'Lead Management API',
          version: '1.0.0',
          description:
            'Modern lead management API built with Elysia.js and better-auth',
        },
        components: (await OpenAPI.getComponents()) as any,
        paths: (await OpenAPI.getPaths()) as any,
        servers: [
          {
            url: env.BETTER_AUTH_URL,
            description: 'API server',
          },
        ],
        tags: [
          {
            name: 'leads',
            description: 'Lead management operations',
          },
          {
            name: 'shipments',
            description: 'Shipment tracking and management operations',
          },
          {
            name: 'Authentication',
            description: 'Authentication and authorization',
          },
        ],
      },
    })
  )
  .use(
    cors({
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
      exposeHeaders: ['Set-Cookie'],
    })
  )
  .use(betterAuthPlugins)
  .use(notificationsRouter)
  .use(communicationsRouter)
  .decorate('db', db)
  .get('/', () => ({ status: 'ok', message: 'Lead Management API' }))
  // .mount('/auth', betterAuthPlugins)
  .get('/health', async () => {
    const health = await healthCheck();
    return { status: 'ok', database: health };
  })
  // Handle preflight OPTIONS requests
  .options('*', () => {
    return new Response(null, { status: 200 });
  })
  .use(createLeadsRouter(notificationServer))
  .use(createShipmentsRouter(notificationServer))
  .listen({
    port: env.PORT,
    hostname: env.HOST,
  });

export type App = typeof app;

// Start Socket.IO server
httpServer.listen(env.SOCKET_PORT, () => {
  logger.info(`Socket.IO server running on port ${env.SOCKET_PORT}`);
});

logger.info(`API server running on ${env.HOST}:${env.PORT}`);

// Start the lifecycle services
cleanupService.startScheduledCleanup(env.CLEANUP_INTERVAL_HOURS);

// Also run shipment lifecycle processing every 24 hours
setInterval(
  async () => {
    try {
      await ShipmentLifecycleService.processLifecycle();
      await LeadLifecycleService.processLifecycle();
      logger.info('Scheduled lifecycle processing completed');
    } catch (error) {
      logger.error('Scheduled lifecycle processing failed', error);
    }
  },
  24 * 60 * 60 * 1000
); // 24 hours

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  cleanupService.stopScheduledCleanup();
  await closeDatabase();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  cleanupService.stopScheduledCleanup();
  await closeDatabase();
  process.exit(0);
});
