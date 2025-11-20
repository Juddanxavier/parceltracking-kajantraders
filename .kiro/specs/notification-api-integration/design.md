# Design Document

## Overview

This design enhances the integration between the notification package and api-client package to provide a seamless, type-safe notification system. The solution builds upon the existing WebSocket-based notification infrastructure and Eden Treaty API client to create a cohesive developer experience.

The design focuses on three key areas:
1. **Type-safe API client methods** for sending notifications
2. **Simplified React hooks** for consuming real-time notifications
3. **Backend helper utilities** for triggering notifications from services

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Admin Application                        │
│  ┌────────────────┐         ┌──────────────────────┐       │
│  │ React Component│────────▶│ useNotifications Hook│       │
│  └────────────────┘         └──────────┬───────────┘       │
│                                         │                    │
│                              ┌──────────▼───────────┐       │
│                              │   API Client (Eden)  │       │
│                              └──────────┬───────────┘       │
└─────────────────────────────────────────┼──────────────────┘
                                          │
                    ┌─────────────────────┼─────────────────┐
                    │                     │                  │
                    │         HTTP        │    WebSocket     │
                    │                     │                  │
┌───────────────────▼─────────────────────▼─────────────────┐
│                      API Server (Elysia)                   │
│  ┌──────────────────┐      ┌──────────────────────────┐  │
│  │ Notification     │      │  Notification Plugin     │  │
│  │ Service Helpers  │─────▶│  (WebSocket + HTTP)      │  │
│  └──────────────────┘      └──────────┬───────────────┘  │
│                                        │                   │
│                             ┌──────────▼───────────┐      │
│                             │ InMemoryNotification │      │
│                             │       Store          │      │
│                             └──────────┬───────────┘      │
│                                        │                   │
│                             ┌──────────▼───────────┐      │
│                             │   Database (Drizzle) │      │
│                             └──────────────────────┘      │
└────────────────────────────────────────────────────────────┘
```

### Component Interaction Flow

**Sending Notifications:**
1. Backend service calls notification helper function
2. Helper validates payload and calls notification store
3. Store saves to database via callback
4. Store broadcasts to connected WebSocket clients
5. Frontend receives notification via WebSocket
6. React hook updates state and triggers toast

**Consuming Notifications:**
1. Component mounts and calls useNotifications hook
2. Hook establishes WebSocket connection
3. Hook fetches existing notifications from API
4. Hook subscribes to user/tenant channel
5. Incoming notifications update React state
6. Component renders notification UI

## Components and Interfaces

### 1. API Client Extensions

**Location:** `packages/api-client/index.ts`

The API client will be enhanced to provide typed notification methods by leveraging the existing Eden Treaty setup. Since Eden Treaty automatically generates types from the Elysia server, we need to ensure the notification routes are properly typed.

```typescript
// The api client already exports the treaty client
// We'll add helper methods for common notification operations

export const notificationHelpers = {
  /**
   * Send notification to a specific user
   */
  async sendToUser(userId: string, notification: Omit<Notification, 'id' | 'timestamp'>) {
    return api.notifications['send-to-user'][userId].post(notification);
  },

  /**
   * Send notification to all users in a tenant
   */
  async sendToTenant(tenantId: string, notification: Omit<Notification, 'id' | 'timestamp'>) {
    return api.notifications['send-to-tenant'][tenantId].post(notification);
  },

  /**
   * Broadcast notification to all connected users
   */
  async broadcast(notification: Omit<Notification, 'id' | 'timestamp'>) {
    return api.notifications.send.post(notification);
  },

  /**
   * Get notification status
   */
  async getStatus() {
    return api.notifications.status.get();
  },
};

// Re-export notification types for frontend use
export type { Notification, NotificationEvent } from '@workspace/notifications';
```

### 2. Enhanced React Hook

**Location:** `packages/ui/src/hooks/use-notifications.ts`

The existing hook will be refactored to use the api-client package and provide better TypeScript support.

```typescript
import { api, notificationHelpers, type Notification } from '@workspace/api-client';

export interface UseNotificationsOptions {
  wsUrl: string;
  userId?: string;
  tenantId?: string;
  autoConnect?: boolean;
  onNotification?: (notification: Notification) => void;
  onError?: (error: Error) => void;
}

export interface UseNotificationsReturn {
  // Connection state
  isConnected: boolean;
  isLoading: boolean;
  
  // Notification data
  notifications: Notification[];
  unreadCount: number;
  
  // Actions
  connect: () => void;
  disconnect: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
}

export function useNotifications(options: UseNotificationsOptions): UseNotificationsReturn;
```

**Key improvements:**
- Uses api-client for all HTTP requests
- Proper TypeScript types from shared package
- Callback support for custom notification handling
- Automatic reconnection with exponential backoff
- Unread count tracking
- Better error handling

### 3. Backend Notification Service

**Location:** `apps/api/src/services/notification.ts`

A new service module that provides helper functions for sending notifications from any backend service.

```typescript
import type { Elysia } from 'elysia';
import type { Notification } from '@workspace/notifications';
import { nanoid } from 'nanoid';

export class NotificationService {
  private app: Elysia;

  constructor(app: Elysia) {
    this.app = app;
  }

  /**
   * Send notification to a specific user
   */
  async sendToUser(
    userId: string,
    notification: Omit<Notification, 'id' | 'timestamp' | 'userId'>
  ): Promise<void> {
    const fullNotification: Notification = {
      id: nanoid(),
      timestamp: Date.now(),
      userId,
      ...notification,
    };

    await (this.app as any).notifications.sendToUser(userId, fullNotification);
  }

  /**
   * Send notification to all users in a tenant
   */
  async sendToTenant(
    tenantId: string,
    notification: Omit<Notification, 'id' | 'timestamp' | 'tenantId'>
  ): Promise<void> {
    const fullNotification: Notification = {
      id: nanoid(),
      timestamp: Date.now(),
      tenantId,
      ...notification,
    };

    await (this.app as any).notifications.sendToTenant(tenantId, fullNotification);
  }

  /**
   * Broadcast notification to all connected users
   */
  async broadcast(
    notification: Omit<Notification, 'id' | 'timestamp'>
  ): Promise<void> {
    const fullNotification: Notification = {
      id: nanoid(),
      timestamp: Date.now(),
      ...notification,
    };

    await (this.app as any).notifications.send(fullNotification);
  }

  /**
   * Get connection status
   */
  async getStatus() {
    return (this.app as any).notifications.getConnectedUsers();
  }
}

// Export singleton instance factory
export function createNotificationService(app: Elysia): NotificationService {
  return new NotificationService(app);
}
```

### 4. Type Exports

**Location:** `packages/notifications/src/index.ts`

Ensure all types are properly exported for use across the application.

```typescript
export * from './types';
export * from './plugin';
export * from './store';
export * from './utils';
```

## Data Models

### Notification Type

The existing `Notification` type from `packages/notifications/src/types.ts` will be used throughout:

```typescript
{
  id: string;                    // Unique identifier (nanoid)
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;                 // Notification title
  message: string;               // Notification message
  timestamp: number;             // Unix timestamp
  userId?: string;               // Target user (optional)
  tenantId?: string;             // Target tenant (optional)
  data?: Record<string, any>;    // Custom payload (optional)
}
```

### WebSocket Message Format

```typescript
// Client to Server
{
  event: 'subscribe' | 'unsubscribe';
  data: {
    userId: string;
    tenantId?: string;
  }
}

// Server to Client
{
  event: 'notification' | 'subscribed' | 'unsubscribed';
  data: Notification | { userId: string; tenantId?: string }
}
```

## Error Handling

### WebSocket Connection Errors

1. **Connection Failed:** Retry with exponential backoff (1s, 2s, 4s, 8s, max 30s)
2. **Connection Dropped:** Automatic reconnection attempt after 3 seconds
3. **Subscription Failed:** Log error and notify user via toast
4. **Message Parse Error:** Log error silently, don't crash the application

### API Request Errors

1. **Network Error:** Return error response with typed error object
2. **Validation Error:** Return 400 with validation details
3. **Authorization Error:** Return 401/403 with error message
4. **Server Error:** Return 500 with generic error message

### Backend Service Errors

1. **Database Save Failed:** Log error but continue with WebSocket delivery
2. **WebSocket Send Failed:** Remove stale connection and log error
3. **Invalid Notification:** Throw validation error with details

## Testing Strategy

### Unit Tests

1. **Notification Store Tests**
   - Test subscription/unsubscription
   - Test sending to user/tenant/all
   - Test connection cleanup
   - Test database callback invocation

2. **API Client Helper Tests**
   - Test typed method calls
   - Test error handling
   - Test response parsing

3. **Backend Service Tests**
   - Test notification creation
   - Test user/tenant targeting
   - Test broadcast functionality

### Integration Tests

1. **WebSocket Connection Tests**
   - Test connection establishment
   - Test subscription flow
   - Test notification delivery
   - Test reconnection logic

2. **End-to-End Notification Flow**
   - Send notification from backend
   - Verify database save
   - Verify WebSocket delivery
   - Verify frontend state update

### Manual Testing

1. **Browser Testing**
   - Test in Chrome, Firefox, Safari
   - Test WebSocket connection stability
   - Test notification UI rendering
   - Test toast notifications

2. **Multi-User Testing**
   - Test user-specific notifications
   - Test tenant-wide notifications
   - Test broadcast notifications
   - Test concurrent connections

## Implementation Notes

### Bun Compatibility

All code must be compatible with Bun runtime:
- Use native WebSocket API (no external libraries needed)
- Use Bun's built-in fetch for HTTP requests
- Ensure all dependencies support Bun

### Performance Considerations

1. **WebSocket Connection Pooling:** Reuse connections per user
2. **Notification Batching:** Consider batching for high-volume scenarios
3. **Database Writes:** Use async writes to avoid blocking WebSocket delivery
4. **Memory Management:** Limit in-memory notification history per user

### Security Considerations

1. **Authentication:** Verify user identity before WebSocket subscription
2. **Authorization:** Ensure users can only receive their own notifications
3. **Tenant Isolation:** Prevent cross-tenant notification leakage
4. **Input Validation:** Validate all notification payloads
5. **Rate Limiting:** Prevent notification spam

## Migration Path

Since the notification infrastructure already exists, the migration will be incremental:

1. **Phase 1:** Add API client helpers and types
2. **Phase 2:** Refactor React hook to use api-client
3. **Phase 3:** Create backend notification service
4. **Phase 4:** Update existing code to use new helpers
5. **Phase 5:** Add comprehensive tests
6. **Phase 6:** Create usage documentation

Existing functionality will continue to work during migration.
