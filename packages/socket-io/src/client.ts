/** @format */

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  Notification,
} from './types';

export interface UseNotificationSocketOptions {
  url: string;
  userId?: string;
  tenantId?: string;
  autoConnect?: boolean;
  onNotification?: (notification: Notification) => void;
  onError?: (error: { message: string; code?: string }) => void;
}

export interface UseNotificationSocketReturn {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  isConnected: boolean;
  notifications: Notification[];
  unreadCount: number;
  connect: () => void;
  disconnect: () => void;
  markAsRead: (notificationId: string) => void;
  markAllAsRead: () => void;
  deleteNotification: (notificationId: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
  clearNotifications: () => void;
  addNotification: (notification: Notification) => void;
}

export const useNotificationSocket = (
  options: UseNotificationSocketOptions
): UseNotificationSocketReturn => {
  const {
    url,
    userId,
    tenantId,
    autoConnect = true,
    onNotification,
    onError,
  } = options;

  const [socket, setSocket] = useState<Socket<
    ServerToClientEvents,
    ClientToServerEvents
  > | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (socket?.connected || !userId) return;

    // Clean up existing socket first
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
    }

    console.log('Connecting to Socket.IO server:', url);
    const newSocket = io(url, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      forceNew: true, // Force a new connection
      reconnection: false, // Disable automatic reconnection, we'll handle it manually
    });

    newSocket.on('connect', () => {
      console.log('Socket.IO connected');
      setIsConnected(true);

      // Join user room
      newSocket.emit('join', { userId, tenantId });
    });

    newSocket.on(
      'connected',
      ({ userId: connectedUserId, tenantId: connectedTenantId }) => {
        console.log(
          `Joined as user ${connectedUserId}${connectedTenantId ? ` in tenant ${connectedTenantId}` : ''}`
        );
      }
    );

    newSocket.on('notification', (notification: Notification) => {
      console.log('Received notification:', notification);
      setNotifications((prev: Notification[]) => [notification, ...prev]);
      onNotification?.(notification);
    });

    newSocket.on('error', (error: { message: string; code?: string }) => {
      console.error('Socket.IO error:', error);
      onError?.(error);
    });

    newSocket.on('disconnect', (reason: string) => {
      console.log('Socket.IO disconnected:', reason);
      setIsConnected(false);

      // Don't reconnect if we're manually disconnecting or if server initiated disconnect
      if (
        reason === 'io server disconnect' ||
        reason === 'io client disconnect'
      ) {
        return;
      }

      // Only reconnect on unexpected disconnections and if we still have a userId
      if (autoConnect && userId && !reconnectTimeoutRef.current) {
        console.log('Scheduling reconnection in 3 seconds...');
        reconnectTimeoutRef.current = setTimeout(() => {
          reconnectTimeoutRef.current = null;
          if (userId && autoConnect) {
            // Double-check conditions
            console.log('Attempting to reconnect...');
            connect();
          }
        }, 3000);
      }
    });

    newSocket.on('connect_error', (error: Error) => {
      console.error('Socket.IO connection error:', error);
      setIsConnected(false);

      // Only retry if we don't already have a reconnection scheduled
      if (autoConnect && userId && !reconnectTimeoutRef.current) {
        console.log('Scheduling connection retry in 5 seconds...');
        reconnectTimeoutRef.current = setTimeout(() => {
          reconnectTimeoutRef.current = null;
          if (userId && autoConnect) {
            // Double-check conditions
            console.log('Retrying connection...');
            connect();
          }
        }, 5000);
      }
    });

    setSocket(newSocket);
  }, [url, userId, tenantId, autoConnect, onNotification, onError]);

  const disconnect = useCallback(() => {
    // Clear any pending reconnection attempts
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if (socket) {
      console.log('Disconnecting Socket.IO...');

      // Remove all listeners to prevent memory leaks
      socket.removeAllListeners();

      // Emit leave event if user is set
      if (userId && socket.connected) {
        socket.emit('leave', { userId });
      }

      // Disconnect and clean up
      socket.disconnect();
      setSocket(null);
    }
    setIsConnected(false);
  }, [socket, userId]);

  const markAsRead = useCallback(
    (notificationId: string) => {
      if (socket && isConnected) {
        socket.emit('markAsRead', { notificationId });
      }

      // Optimistically update local state
      setNotifications((prev: Notification[]) =>
        prev.map((notif: Notification) =>
          notif.id === notificationId
            ? { ...notif, isRead: true, readAt: new Date().toISOString() }
            : notif
        )
      );
    },
    [socket, isConnected]
  );

  const markAllAsRead = useCallback(() => {
    if (socket && isConnected) {
      socket.emit('markAllAsRead');
    }

    // Optimistically update local state
    setNotifications((prev: Notification[]) =>
      prev.map((notif: Notification) => ({
        ...notif,
        isRead: true,
        readAt: new Date().toISOString(),
      }))
    );
  }, [socket, isConnected]);

  const deleteNotification = useCallback(async (notificationId: string) => {
    try {
      // Delete from database via API
      const response = await fetch(
        `http://localhost:8000/notifications/${notificationId}`,
        {
          method: 'DELETE',
          credentials: 'include',
        }
      );

      if (response.ok) {
        // Remove from local state
        setNotifications((prev: Notification[]) =>
          prev.filter((notif: Notification) => notif.id !== notificationId)
        );
      } else {
        console.error('Failed to delete notification');
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }, []);

  const clearAllNotifications = useCallback(async () => {
    try {
      // Delete all from database via API
      const response = await fetch(
        'http://localhost:8000/notifications/clear-all',
        {
          method: 'DELETE',
          credentials: 'include',
        }
      );

      if (response.ok) {
        // Clear local state
        setNotifications([]);
      } else {
        console.error('Failed to clear all notifications');
      }
    } catch (error) {
      console.error('Error clearing all notifications:', error);
    }
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const addNotification = useCallback((notification: Notification) => {
    setNotifications((prev: Notification[]) => [notification, ...prev]);
  }, []);

  // Auto-connect when userId is available
  useEffect(() => {
    if (autoConnect && userId && !socket?.connected) {
      const timeoutId = setTimeout(() => {
        connect();
      }, 100); // Small delay to prevent rapid reconnections

      return () => {
        clearTimeout(timeoutId);
      };
    }

    return () => {
      // Only disconnect on unmount, not on every re-render
      if (socket) {
        disconnect();
      }
    };
  }, [userId, autoConnect]); // Remove connect, disconnect, socket from dependencies

  // Calculate unread count
  const unreadCount = notifications.filter(
    (n: Notification) => !n.isRead
  ).length;

  return {
    socket,
    isConnected,
    notifications,
    unreadCount,
    connect,
    disconnect,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    clearNotifications,
    addNotification,
  };
};
