/** @format */

import { Elysia } from 'elysia';
import { openapi } from '@elysiajs/openapi';
import { cors } from '@elysiajs/cors';
import { createServer } from 'http';
import { eq, and, desc, count } from 'drizzle-orm';

import { env } from './config/environment';
import { logger } from './utils/logger';
import { db, closeDatabase, healthCheck, getPoolStats } from './db';
import { betterAuthPlugins, OpenAPI } from './http/plugins/better-auth';
import { createLeadsRouter } from './leads/leadsRouter';
import { createShipmentsRouter } from './shipments/shipmentsRouter';
import { cleanupService, LeadLifecycleService } from './services/cleanup';
import { ShipmentLifecycleService } from './services/shipment-lifecycle';
import { notificationsRouter } from './notifications/notificationsRouter';
import { communicationsRouter } from './communications/communicationsRouter';
import { errorsRouter } from './errors/errorsRouter';
import { notification, type NewNotification } from './db/schema/notifications';
import { TemplateService } from './templates/service';
import { CommunicationsService } from './services/communications';
import { ShipmentNotificationService } from './services/shipment-notifications';
import {
  NotificationSocketServer,
  DatabaseNotificationStore,
} from '@workspace/socket-io/server';

// Import new error handling and middleware
import { createErrorMiddleware } from './middleware/error-handler';
import {
  createCorrelationIdMiddleware,
  createRequestLoggingMiddleware,
} from './middleware/correlation-id';
import { createRateLimit, securityHeaders } from './middleware/security';
import { enhancedAuthMiddleware } from './middleware/auth';
import { DatabaseService } from './services/database';
import { ErrorLoggingService } from './services/error-logging';
import { createNotificationService } from './services/notification';
import { saveNotificationToDatabase } from './services/notification-db-callback';

// Note: The API currently uses Socket.IO for notifications (@workspace/socket-io)
// To use the notification plugin from @workspace/notifications instead, you can:
//
// import { notificationPlugin } from '@workspace/notifications';
//
// app.use(notificationPlugin({
//   path: '/notifications',
//   dbSaveCallback: saveNotificationToDatabase,
// }));
//
// The saveNotificationToDatabase callback is available in ./services/notification-db-callback.ts

// Create database notification store
const databaseStore = new DatabaseNotificationStore({
  async saveNotification(notificationData: any) {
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

  async markAsRead(userId: string, notificationId: string) {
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

  async markAllAsRead(userId: string) {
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

  async getUnreadCount(userId: string) {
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

  async getNotifications(
    userId: string,
    options: { page?: number; limit?: number; unreadOnly?: boolean } = {}
  ) {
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
  // Add correlation ID middleware first
  .use(createCorrelationIdMiddleware())
  // Add request logging middleware
  .use(createRequestLoggingMiddleware())
  // Add security middleware
  .use(createRateLimit('api'))
  .use(securityHeaders())
  // Add error handling middleware
  .use(createErrorMiddleware())
  // Add enhanced authentication middleware
  .use(enhancedAuthMiddleware)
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
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Cookie',
        'x-correlation-id',
      ],
      exposeHeaders: ['Set-Cookie', 'x-correlation-id'],
    })
  )
  .use(betterAuthPlugins)
  .use(notificationsRouter)
  .use(communicationsRouter)
  .use(errorsRouter)
  .decorate('db', db)
  .decorate('dbService', DatabaseService)
  .get('/', () => ({ status: 'ok', message: 'Lead Management API' }))
  // Enhanced health check endpoint
  .get('/health', async ({ store }) => {
    const correlationId = (store as any).correlationId;
    const health = await DatabaseService.healthCheck({ correlationId });
    const poolStats = getPoolStats();

    return {
      status: health.healthy ? 'ok' : 'degraded',
      database: health,
      pool: poolStats,
      timestamp: new Date().toISOString(),
      correlationId,
      version: '1.0.0',
      environment: env.NODE_ENV,
    };
  })
  // Add detailed health check endpoint
  .get('/health/detailed', async ({ store }) => {
    const correlationId = (store as any).correlationId;
    const [dbHealth, dbStats, poolStats] = await Promise.all([
      DatabaseService.healthCheck({ correlationId }),
      DatabaseService.getStats({ correlationId }).catch(() => null),
      Promise.resolve(getPoolStats()),
    ]);

    return {
      status: dbHealth.healthy ? 'ok' : 'degraded',
      database: dbHealth,
      statistics: dbStats,
      pool: poolStats,
      timestamp: new Date().toISOString(),
      correlationId,
      version: '1.0.0',
      environment: env.NODE_ENV,
    };
  })
  // Add database monitoring endpoint
  .get('/health/database', async ({ store }) => {
    const correlationId = (store as any).correlationId;

    try {
      const [connectionHealth, poolStats, dbStats] = await Promise.all([
        healthCheck(),
        Promise.resolve(getPoolStats()),
        DatabaseService.getStats({ correlationId }).catch(() => null),
      ]);

      return {
        status: connectionHealth.healthy ? 'healthy' : 'unhealthy',
        connection: connectionHealth,
        pool: poolStats,
        statistics: dbStats,
        timestamp: new Date().toISOString(),
        correlationId,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
        correlationId,
      };
    }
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

// Create and export NotificationService instance for use in other services
export const notificationService =
  createNotificationService(notificationServer);

// Initialize template system
const templateService = new TemplateService();

// Pass template service to services that need it
CommunicationsService.setTemplateService(templateService);
ShipmentNotificationService.setTemplateService(templateService);

// Initialize ShipmentNotificationService with NotificationService
ShipmentNotificationService.setNotificationService(notificationService);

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
