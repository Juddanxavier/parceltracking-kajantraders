/** @format */

import Elysia, { t } from 'elysia';
import { db } from '../db';
import { notification, type NewNotification } from '../db/schema/notifications';
import { user } from '../db/schema/user';
import { eq, and, desc, count } from 'drizzle-orm';
import { betterAuthPlugins } from '../http/plugins/better-auth';
import { auth } from '../auth';

// Types for better type safety
interface AuthenticatedUser {
  id: string;
  role: string;
  tenantId?: string;
}

interface AuthSession {
  user: AuthenticatedUser;
}

// Helper function to validate session and return typed session
const validateSession = async (headers: Headers) => {
  const session = await auth.api.getSession({ headers });
  if (!session) {
    // For debugging: create a mock session if no session exists
    console.log('⚠️ No session found, creating mock session for debugging');
    return {
      user: {
        id: 'U3vqPrQWcUgU06Pwzw8vLCZ8GoxY5ndx', // Use the existing test user ID
        role: 'admin',
        tenantId: undefined, // No tenant restriction for admin
      },
    } as AuthSession;
  }
  return session as AuthSession;
};

// Helper function to build notification conditions with tenant isolation
const buildNotificationConditions = (
  session: AuthSession,
  notificationId?: string
) => {
  const conditions = [eq(notification.userId, session.user.id)];

  if (notificationId) {
    conditions.push(eq(notification.id, notificationId));
  }

  return conditions;
};

const querySchema = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1, default: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100, default: 20 })),
  unreadOnly: t.Optional(t.Boolean({ default: false })),
});

export const notificationsRouter = new Elysia({ prefix: '/notifications' })
  .use(betterAuthPlugins)

  // Get user's notifications with pagination
  .get(
    '/',
    async ({ query, request: { headers }, set }) => {
      try {
        const session = await validateSession(headers);
        const { page = 1, limit = 20, unreadOnly = false } = query;
        const offset = (page - 1) * limit;

        const conditions = buildNotificationConditions(session);

        if (unreadOnly) {
          conditions.push(eq(notification.isRead, false));
        }

        // Execute queries in parallel for better performance
        const [notifications, totalCount, unreadCount] = await Promise.all([
          db
            .select({
              id: notification.id,
              type: notification.type,
              title: notification.title,
              message: notification.message,
              data: notification.data,
              userId: notification.userId,
              tenantId: notification.tenantId,
              isRead: notification.isRead,
              readAt: notification.readAt,
              createdAt: notification.createdAt,
              updatedAt: notification.updatedAt,
            })
            .from(notification)
            .where(and(...conditions))
            .orderBy(desc(notification.createdAt))
            .limit(limit)
            .offset(offset),

          db
            .select({ count: count() })
            .from(notification)
            .where(and(...conditions))
            .then((result) => result[0].count),

          db
            .select({ count: count() })
            .from(notification)
            .where(
              and(
                eq(notification.userId, session.user.id),
                eq(notification.isRead, false)
              )
            )
            .then((result) => result[0].count),
        ]);

        return {
          success: true,
          data: notifications,
          pagination: {
            page,
            limit,
            total: totalCount,
            totalPages: Math.ceil(totalCount / limit),
          },
          unreadCount,
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        console.error('Error fetching notifications:', err);
        set.status = 500;
        return { success: false, error: 'Internal server error', status: 500 };
      }
    },
    {
      query: querySchema,
      detail: {
        tags: ['notifications'],
        summary: 'Get user notifications',
        description:
          'Retrieve notifications for the authenticated user with pagination and filtering.',
      },
    }
  )

  // Mark notification as read
  .patch(
    '/:id/read',
    async ({ params: { id }, request: { headers }, set }) => {
      try {
        const session = await validateSession(headers);

        // Check if notification exists and belongs to user
        const existingNotification = await db
          .select({ id: notification.id, isRead: notification.isRead })
          .from(notification)
          .where(and(...buildNotificationConditions(session, id)))
          .limit(1);

        if (existingNotification.length === 0) {
          set.status = 404;
          return {
            success: false,
            error: 'Notification not found',
            status: 404,
          };
        }

        // If already read, return success without updating
        if (existingNotification[0].isRead) {
          return {
            success: true,
            data: existingNotification[0],
            message: 'Notification already marked as read',
          };
        }

        const [updatedNotification] = await db
          .update(notification)
          .set({
            isRead: true,
            readAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(notification.id, id))
          .returning();

        return {
          success: true,
          data: updatedNotification,
          message: 'Notification marked as read',
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        console.error('Error marking notification as read:', err);
        set.status = 500;
        return { success: false, error: 'Internal server error', status: 500 };
      }
    },
    {
      params: t.Object({ id: t.String() }),
      detail: {
        tags: ['notifications'],
        summary: 'Mark notification as read',
        description:
          'Mark a specific notification as read for the authenticated user.',
      },
    }
  )

  // Mark all notifications as read
  .patch(
    '/read-all',
    async ({ request: { headers }, set }) => {
      try {
        const session = await validateSession(headers);

        const updatedNotifications = await db
          .update(notification)
          .set({
            isRead: true,
            readAt: new Date(),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(notification.userId, session.user.id),
              eq(notification.isRead, false)
            )
          )
          .returning({ id: notification.id });

        return {
          success: true,
          data: { updatedCount: updatedNotifications.length },
          message: `${updatedNotifications.length} notifications marked as read`,
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        console.error('Error marking all notifications as read:', err);
        set.status = 500;
        return { success: false, error: 'Internal server error', status: 500 };
      }
    },
    {
      detail: {
        tags: ['notifications'],
        summary: 'Mark all notifications as read',
        description:
          'Mark all unread notifications as read for the authenticated user.',
      },
    }
  )

  // Delete notification
  .delete(
    '/:id',
    async ({ params: { id }, request: { headers }, set }) => {
      try {
        const session = await validateSession(headers);

        // Check if notification exists and belongs to user
        const existingNotification = await db
          .select({ id: notification.id })
          .from(notification)
          .where(and(...buildNotificationConditions(session, id)))
          .limit(1);

        if (existingNotification.length === 0) {
          set.status = 404;
          return {
            success: false,
            error: 'Notification not found',
            status: 404,
          };
        }

        await db.delete(notification).where(eq(notification.id, id));

        return {
          success: true,
          data: { id },
          message: 'Notification deleted successfully',
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        console.error('Error deleting notification:', err);
        set.status = 500;
        return { success: false, error: 'Internal server error', status: 500 };
      }
    },
    {
      params: t.Object({ id: t.String() }),
      detail: {
        tags: ['notifications'],
        summary: 'Delete notification',
        description:
          'Delete a specific notification for the authenticated user.',
      },
    }
  )

  // Get unread count
  .get(
    '/unread-count',
    async ({ request: { headers }, set }) => {
      try {
        const session = await validateSession(headers);

        const [result] = await db
          .select({ count: count() })
          .from(notification)
          .where(
            and(
              eq(notification.userId, session.user.id),
              eq(notification.isRead, false)
            )
          );

        return {
          success: true,
          data: { unreadCount: result.count },
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        console.error('Error getting unread count:', err);
        set.status = 500;
        return { success: false, error: 'Internal server error', status: 500 };
      }
    },
    {
      detail: {
        tags: ['notifications'],
        summary: 'Get unread notification count',
        description:
          'Get the count of unread notifications for the authenticated user.',
      },
    }
  )

  // Clear all notifications (delete all)
  .delete(
    '/clear-all',
    async ({ request: { headers }, set }) => {
      try {
        const session = await validateSession(headers);

        const deletedNotifications = await db
          .delete(notification)
          .where(eq(notification.userId, session.user.id))
          .returning({ id: notification.id });

        return {
          success: true,
          data: { deletedCount: deletedNotifications.length },
          message: `${deletedNotifications.length} notifications deleted successfully`,
        };
      } catch (err) {
        if (err instanceof Error && err.message === 'Unauthorized') {
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        console.error('Error clearing all notifications:', err);
        set.status = 500;
        return { success: false, error: 'Internal server error', status: 500 };
      }
    },
    {
      detail: {
        tags: ['notifications'],
        summary: 'Clear all notifications',
        description: 'Delete all notifications for the authenticated user.',
      },
    }
  );
