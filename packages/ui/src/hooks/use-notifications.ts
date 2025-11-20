/** @format */

/**
 * React hook for managing real-time notifications via WebSocket
 *
 * This hook provides:
 * - Automatic WebSocket connection management
 * - Real-time notification delivery
 * - Notification state management
 * - Database persistence integration
 * - Automatic reconnection with exponential backoff
 * - Toast notifications for incoming messages
 *
 * @module useNotifications
 *
 * @example
 * // Basic usage
 * import { useNotifications } from '@workspace/ui/hooks/use-notifications';
 *
 * function MyComponent() {
 *   const { notifications, unreadCount, isConnected } = useNotifications({
 *     wsUrl: 'ws://localhost:8000/notifications',
 *     userId: 'user-123',
 *     autoConnect: true,
 *   });
 *
 *   return (
 *     <div>
 *       <p>Status: {isConnected ? 'Connected' : 'Disconnected'}</p>
 *       <p>Unread: {unreadCount}</p>
 *     </div>
 *   );
 * }
 *
 * @example
 * // With custom notification handler
 * const { notifications } = useNotifications({
 *   wsUrl: process.env.NEXT_PUBLIC_WS_URL!,
 *   userId: currentUser.id,
 *   autoConnect: true,
 *   onNotification: (notification) => {
 *     if (notification.data?.priority === 'urgent') {
 *       showUrgentModal(notification);
 *     }
 *   },
 *   onError: (error) => {
 *     console.error('Notification error:', error);
 *   },
 * });
 *
 * @example
 * // Manual connection control
 * const { connect, disconnect, isConnected } = useNotifications({
 *   wsUrl: 'ws://localhost:8000/notifications',
 *   userId: 'user-123',
 *   autoConnect: false, // Don't auto-connect
 * });
 *
 * // Connect manually
 * <button onClick={connect}>Connect</button>
 * <button onClick={disconnect}>Disconnect</button>
 *
 * @example
 * // Managing notifications
 * const {
 *   notifications,
 *   markAsRead,
 *   markAllAsRead,
 *   deleteNotification,
 *   clearAllNotifications,
 * } = useNotifications({
 *   wsUrl: process.env.NEXT_PUBLIC_WS_URL!,
 *   userId: currentUser.id,
 *   autoConnect: true,
 * });
 *
 * // Mark single notification as read
 * await markAsRead('notif-123');
 *
 * // Mark all as read
 * await markAllAsRead();
 *
 * // Delete a notification
 * await deleteNotification('notif-123');
 *
 * // Clear all notifications
 * await clearAllNotifications();
 */

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { api, type Notification } from '@workspace/api-client';

/**
 * Options for configuring the useNotifications hook
 */
export interface UseNotificationsOptions {
  /** WebSocket URL for notification server (e.g., 'ws://localhost:8000/notifications') */
  wsUrl: string;
  /** User ID to subscribe to notifications for */
  userId?: string;
  /** Tenant ID for tenant-scoped notifications (optional) */
  tenantId?: string;
  /** Whether to automatically connect on mount (default: true) */
  autoConnect?: boolean;
  /** Callback invoked when a notification is received */
  onNotification?: (notification: Notification) => void;
  /** Callback invoked when an error occurs */
  onError?: (error: Error) => void;
}

/**
 * Return value from the useNotifications hook
 */
export interface UseNotificationsReturn {
  // Connection state
  /** Whether the WebSocket connection is active */
  isConnected: boolean;
  /** Whether notifications are being loaded from the database */
  isLoading: boolean;

  // Notification data
  /** Array of all notifications */
  notifications: Notification[];
  /** Count of unread notifications */
  unreadCount: number;

  // Actions
  /** Manually connect to the WebSocket server */
  connect: () => void;
  /** Manually disconnect from the WebSocket server */
  disconnect: () => void;
  /** Mark a specific notification as read */
  markAsRead: (id: string) => Promise<void>;
  /** Mark all notifications as read */
  markAllAsRead: () => Promise<void>;
  /** Delete a specific notification */
  deleteNotification: (id: string) => Promise<void>;
  /** Clear all notifications */
  clearAllNotifications: () => Promise<void>;
  /** Manually fetch notifications from the database */
  fetchNotifications: () => Promise<void>;
}

export const useNotifications = (
  options: UseNotificationsOptions
): UseNotificationsReturn => {
  const {
    wsUrl,
    userId,
    tenantId,
    autoConnect = true,
    onNotification,
    onError,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 10;

  // Calculate exponential backoff delay
  const getReconnectDelay = useCallback(() => {
    const baseDelay = 1000; // 1 second
    const maxDelay = 30000; // 30 seconds
    const delay = Math.min(
      baseDelay * Math.pow(2, reconnectAttemptsRef.current),
      maxDelay
    );
    return delay;
  }, []);

  // Fetch existing notifications from database using api-client
  const fetchNotifications = useCallback(async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      const response = await api.notifications.get({
        query: {
          unreadOnly: false,
          limit: 50,
          page: 1,
        },
      });

      if (
        response.data &&
        'success' in response.data &&
        response.data.success
      ) {
        const data = response.data.data;
        const unreadCountData = response.data.unreadCount;

        if (data) {
          // Convert database format to hook format
          const dbNotifications = data.map((dbNotif: any) => ({
            id: dbNotif.id,
            type: dbNotif.type,
            title: dbNotif.title,
            message: dbNotif.message,
            timestamp: new Date(dbNotif.createdAt).getTime(),
            userId: dbNotif.userId,
            tenantId: dbNotif.tenantId,
            data: dbNotif.data,
          }));
          setNotifications(dbNotifications);
          setUnreadCount(unreadCountData || 0);
        }
      }
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error('Failed to fetch notifications');
      onError?.(err);
    } finally {
      setIsLoading(false);
    }
  }, [userId, onError]);

  // Mark notification as read in database using api-client
  const markAsRead = useCallback(
    async (notificationId: string) => {
      try {
        const response = await api
          .notifications({ id: notificationId })
          .read.patch();

        if (
          response.data &&
          'success' in response.data &&
          response.data.success
        ) {
          // Update local state to mark as read
          setNotifications((prev) =>
            prev.map((n) =>
              n.id === notificationId ? { ...n, isRead: true } : n
            )
          );
          // Decrement unread count
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
      } catch (error) {
        const err =
          error instanceof Error
            ? error
            : new Error('Failed to mark notification as read');
        onError?.(err);
      }
    },
    [onError]
  );

  // Mark all notifications as read in database using api-client
  const markAllAsRead = useCallback(async () => {
    try {
      const response = await api.notifications['read-all'].patch();

      if (
        response.data &&
        'success' in response.data &&
        response.data.success
      ) {
        // Update local state to mark all as read
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        // Reset unread count
        setUnreadCount(0);
      }
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error('Failed to mark all notifications as read');
      onError?.(err);
    }
  }, [onError]);

  // Delete a notification using api-client
  const deleteNotification = useCallback(
    async (notificationId: string) => {
      try {
        const response = await api
          .notifications({ id: notificationId })
          .delete();

        if (
          response.data &&
          'success' in response.data &&
          response.data.success
        ) {
          // Remove from local state
          setNotifications((prev) => {
            const notification = prev.find((n) => n.id === notificationId);
            // If the notification was unread, decrement the count
            if (notification && !(notification as any).isRead) {
              setUnreadCount((count) => Math.max(0, count - 1));
            }
            return prev.filter((n) => n.id !== notificationId);
          });
        }
      } catch (error) {
        const err =
          error instanceof Error
            ? error
            : new Error('Failed to delete notification');
        onError?.(err);
      }
    },
    [onError]
  );

  // Clear all notifications using api-client
  const clearAllNotifications = useCallback(async () => {
    try {
      const response = await api.notifications['clear-all'].delete();

      if (
        response.data &&
        'success' in response.data &&
        response.data.success
      ) {
        // Clear local state
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error('Failed to clear all notifications');
      onError?.(err);
    }
  }, [onError]);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      reconnectAttemptsRef.current = 0; // Reset reconnect attempts on successful connection

      if (userId) {
        // Small delay to ensure connection is fully established
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                event: 'subscribe',
                data: { userId, tenantId },
              })
            );
          }
        }, 100);
      }
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (message.event === 'notification' && message.data) {
          const notification = message.data as Notification;
          setNotifications((prev) => [notification, ...prev]);

          // Increment unread count for new notifications
          setUnreadCount((prev) => prev + 1);

          // Call custom notification handler if provided
          onNotification?.(notification);

          // Show toast notification
          switch (notification.type) {
            case 'success':
              toast.success(notification.title, {
                description: notification.message,
              });
              break;
            case 'error':
              toast.error(notification.title, {
                description: notification.message,
              });
              break;
            case 'warning':
              toast.warning(notification.title, {
                description: notification.message,
              });
              break;
            default:
              toast(notification.title, {
                description: notification.message,
              });
          }
        }
      } catch (error) {
        const err =
          error instanceof Error
            ? error
            : new Error('Failed to parse notification message');
        onError?.(err);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);

      // Auto-reconnect with exponential backoff if enabled and under max attempts
      if (
        autoConnect &&
        userId &&
        reconnectAttemptsRef.current < maxReconnectAttempts
      ) {
        const delay = getReconnectDelay();
        reconnectAttemptsRef.current += 1;

        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      }
    };

    ws.onerror = () => {
      setIsConnected(false);
      const err = new Error('WebSocket connection error');
      onError?.(err);
    };
  }, [
    wsUrl,
    userId,
    tenantId,
    autoConnect,
    onNotification,
    onError,
    getReconnectDelay,
  ]);

  const disconnect = useCallback(() => {
    // Clear any pending reconnection
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    // Reset reconnect attempts
    reconnectAttemptsRef.current = 0;

    if (wsRef.current) {
      if (userId && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(
            JSON.stringify({
              event: 'unsubscribe',
              data: { userId },
            })
          );
        } catch (error) {
          const err =
            error instanceof Error
              ? error
              : new Error('Failed to send unsubscribe message');
          onError?.(err);
        }
      }
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  }, [userId, onError]);

  useEffect(() => {
    if (autoConnect && userId) {
      fetchNotifications(); // Fetch existing notifications first
      connect(); // Then connect to WebSocket for real-time updates
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, userId, fetchNotifications, connect, disconnect]);

  return {
    isConnected,
    isLoading,
    notifications,
    unreadCount,
    connect,
    disconnect,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    fetchNotifications,
  };
};
