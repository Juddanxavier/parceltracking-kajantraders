/** @format */

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: number;
  userId: string;
  tenantId?: string;
  data?: Record<string, any>;
  isRead?: boolean;
  readAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServerToClientEvents {
  notification: (notification: Notification) => void;
  connected: (data: { userId: string; tenantId?: string }) => void;
  disconnected: (data: { userId: string }) => void;
  error: (error: { message: string; code?: string }) => void;
}

export interface ClientToServerEvents {
  join: (data: { userId: string; tenantId?: string }) => void;
  leave: (data: { userId: string }) => void;
  markAsRead: (data: { notificationId: string }) => void;
  markAllAsRead: () => void;
}

export interface InterServerEvents {
  // Events between server instances (for scaling)
}

export interface SocketData {
  userId?: string;
  tenantId?: string;
}

export interface NotificationStore {
  saveNotification(notification: Notification): Promise<void>;
  markAsRead(userId: string, notificationId: string): Promise<void>;
  markAllAsRead(userId: string): Promise<void>;
  getUnreadCount(userId: string): Promise<number>;
  getNotifications(
    userId: string,
    options?: {
      page?: number;
      limit?: number;
      unreadOnly?: boolean;
    }
  ): Promise<{
    notifications: Notification[];
    total: number;
    unreadCount: number;
  }>;
}
