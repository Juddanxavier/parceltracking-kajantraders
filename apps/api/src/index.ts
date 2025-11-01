/** @format */

import { Elysia } from 'elysia';
import { openapi } from '@elysiajs/openapi';
import { db, closeDatabase, healthCheck } from './db';
import { betterAuthPlugins, OpenAPI } from './http/plugins/better-auth';
import { cors } from '@elysiajs/cors';
import { createLeadsRouter } from './leads/leadsRouter';
import { cleanupService } from './services/cleanup';
import { lead } from './db/schema/leads';
import { eq, and, desc, count } from 'drizzle-orm';
import { notificationsRouter } from './notifications/notificationsRouter';
import { notification, type NewNotification } from './db/schema/notifications';
import {
  NotificationSocketServer,
  DatabaseNotificationStore,
} from '@workspace/socket-io/server';
import { createServer } from 'http';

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
      console.error('Failed to save notification to database:', error);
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
      console.error('Failed to mark notification as read:', error);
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
      console.error('Failed to mark all notifications as read:', error);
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
      console.error('Failed to get unread count:', error);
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
      console.error('Failed to get notifications:', error);
      return { notifications: [], total: 0, unreadCount: 0 };
    }
  },
});

// Create HTTP server for Socket.IO
const httpServer = createServer();

// Create Socket.IO notification server
const notificationServer = new NotificationSocketServer(httpServer, {
  cors: {
    origin: ['http://localhost:3000', 'http://localhost:3001'],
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
            url: 'http://localhost:8000',
            description: 'Development server',
          },
        ],
        tags: [
          {
            name: 'leads',
            description: 'Lead management operations',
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
      origin: ['http://localhost:3000', 'http://localhost:3001'],
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
      exposeHeaders: ['Set-Cookie'],
    })
  )
  .use(betterAuthPlugins)
  .use(notificationsRouter)
  .decorate('db', db)
  .get('/', () => 'Hello Elysia 🦊')
  .get('/test', () => ({ success: true, message: 'API is working!' }))
  // Test endpoint for leads without auth (temporary debugging)
  .get('/leads/test', async () => {
    try {
      const leadsCount = await db
        .select()
        .from(lead)
        .where(eq(lead.isDeleted, false));
      return {
        success: true,
        message: 'Leads test endpoint working',
        count: leadsCount.length,
        sampleLead: leadsCount[0] || null,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  })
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
  .listen({
    port: 8000,
    hostname: 'localhost',
  });

export type App = typeof app;

// Start Socket.IO server
httpServer.listen(8001, () => {
  console.log('🔌 Socket.IO server running on http://localhost:8001');
});

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);

// Start the cleanup service (runs every 24 hours)
cleanupService.startScheduledCleanup(24);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  cleanupService.stopScheduledCleanup();
  await closeDatabase();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('Received SIGINT, shutting down gracefully...');
  cleanupService.stopScheduledCleanup();
  await closeDatabase();
  process.exit(0);
});
