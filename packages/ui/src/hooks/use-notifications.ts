/** @format */

'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: number;
  userId?: string;
  tenantId?: string;
  data?: Record<string, any>;
}

export interface UseNotificationsOptions {
  wsUrl: string;
  userId?: string;
  tenantId?: string;
  autoConnect?: boolean;
  apiUrl?: string;
}

export const useNotifications = (options: UseNotificationsOptions) => {
  const {
    wsUrl,
    userId,
    tenantId,
    autoConnect = true,
    apiUrl = 'http://localhost:8000',
  } = options;
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch existing notifications from database
  const fetchNotifications = async () => {
    if (!userId) return;

    setIsLoading(true);
    try {
      const response = await fetch(
        `${apiUrl}/notifications?unreadOnly=true&limit=50`,
        {
          credentials: 'include',
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          // Convert database format to hook format
          const dbNotifications = data.data.map((dbNotif: any) => ({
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
        }
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Mark notification as read in database
  const markAsRead = async (notificationId: string) => {
    try {
      await fetch(`${apiUrl}/notifications/${notificationId}/read`, {
        method: 'PATCH',
        credentials: 'include',
      });
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  // Mark all notifications as read in database
  const markAllAsRead = async () => {
    try {
      await fetch(`${apiUrl}/notifications/read-all`, {
        method: 'PATCH',
        credentials: 'include',
      });
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const connect = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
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
        console.error('Failed to parse notification message:', error);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      // Auto-reconnect after 3 seconds if it was an unexpected close
      if (autoConnect && userId) {
        reconnectTimeoutRef.current = setTimeout(() => {
          console.log('Attempting to reconnect WebSocket...');
          connect();
        }, 3000);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
    };
  };

  const disconnect = () => {
    // Clear any pending reconnection
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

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
          console.warn('Failed to send unsubscribe message:', error);
        }
      }
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
  };

  const clearNotifications = async () => {
    await markAllAsRead();
    setNotifications([]);
  };

  const removeNotification = async (id: string) => {
    await markAsRead(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  useEffect(() => {
    if (autoConnect && userId) {
      fetchNotifications(); // Fetch existing notifications first
      connect(); // Then connect to WebSocket for real-time updates
    }

    return () => {
      disconnect();
    };
  }, [wsUrl, userId, tenantId, autoConnect]);

  return {
    isConnected,
    notifications,
    isLoading,
    connect,
    disconnect,
    clearNotifications,
    removeNotification,
    fetchNotifications,
  };
};
