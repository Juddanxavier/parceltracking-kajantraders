/** @format */

import { Elysia } from 'elysia';
import { NotificationEventSchema, type Notification } from './types';
import { InMemoryNotificationStore } from './store';

export interface NotificationPluginOptions {
  path?: string;
  store?: InMemoryNotificationStore;
  dbSaveCallback?: (notification: Notification) => Promise<void>;
}

export const notificationPlugin = (options: NotificationPluginOptions = {}) => {
  const {
    path = '/notifications',
    store = new InMemoryNotificationStore(options.dbSaveCallback),
    dbSaveCallback,
  } = options;

  return new Elysia({ name: 'notifications' })
    .decorate('notifications', store)
    .ws(path, {
      body: NotificationEventSchema,
      message(ws, message) {
        const { event, data } = message;

        switch (event) {
          case 'subscribe':
            const { userId, tenantId } = data || {};
            if (userId) {
              store.subscribe(userId, ws, tenantId);
              ws.send(
                JSON.stringify({
                  event: 'subscribed',
                  data: { userId, tenantId },
                })
              );
            }
            break;

          case 'unsubscribe':
            const { userId: unsubUserId } = data || {};
            if (unsubUserId) {
              store.unsubscribe(unsubUserId);
              ws.send(
                JSON.stringify({
                  event: 'unsubscribed',
                  data: { userId: unsubUserId },
                })
              );
            }
            break;
        }
      },
      close(ws) {
        // Clean up connections when WebSocket closes
        for (const userId of store.getConnectedUsers()) {
          const userWs = (store as any).connections.get(userId);
          if (userWs === ws) {
            store.unsubscribe(userId);
            break;
          }
        }
      },
    })
    .post('/notifications/send', async ({ body, notifications }) => {
      await notifications.send(body as Notification);
      return { success: true };
    })
    .post(
      '/notifications/send-to-user/:userId',
      async ({ params, body, notifications }) => {
        await notifications.sendToUser(params.userId, body as Notification);
        return { success: true };
      }
    )
    .post(
      '/notifications/send-to-tenant/:tenantId',
      async ({ params, body, notifications }) => {
        await notifications.sendToTenant(params.tenantId, body as Notification);
        return { success: true };
      }
    )
    .get('/notifications/status', ({ notifications }) => {
      return {
        connectedUsers: notifications.getConnectedUsers().length,
        users: notifications.getConnectedUsers(),
      };
    });
};
