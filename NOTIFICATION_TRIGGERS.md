# 🔔 Triggering Notifications

This guide explains how to trigger notifications in the Socket.IO notification system. Notifications can be triggered through various methods depending on your use case.

## 📋 Table of Contents

- [System Overview](#system-overview)
- [Automatic Triggers](#automatic-triggers)
- [Manual API Triggers](#manual-api-triggers)
- [Server-Side Integration](#server-side-integration)
- [Client-Side Testing](#client-side-testing)
- [Notification Types](#notification-types)
- [Best Practices](#best-practices)
- [Examples](#examples)

## 🏗️ System Overview

The notification system consists of:
- **API Server**: `http://localhost:8000` (Elysia.js)
- **Socket.IO Server**: `http://localhost:8001` (Real-time delivery)
- **Database**: PostgreSQL (Persistent storage)
- **Client**: React components with Socket.IO client

```
Trigger → API → Socket.IO Server → Database + Real-time Delivery → UI
```

## ⚡ Automatic Triggers

### Lead Status Changes
Notifications are automatically triggered when lead statuses change:

```http
PATCH /leads/:id/status
Content-Type: application/json

{
  "status": "contacted"  // or "converted"
}
```

**Triggers:**
- `contacted` → Info notification
- `converted` → Success notification

**Example Response:**
```json
{
  "success": true,
  "data": { "id": "lead-123", "status": "contacted" },
  "message": "Lead status changed to contacted"
}
```

## 🎯 Manual API Triggers

### Send to Specific User

```http
POST /notifications/send-to-user/:userId
Content-Type: application/json

{
  "id": "notification-uuid",
  "type": "success",
  "title": "Order Completed",
  "message": "Your order #12345 has been processed successfully",
  "timestamp": 1699123456789,
  "data": {
    "orderId": "12345",
    "amount": 99.99
  }
}
```

### Send to Tenant (All Users)

```http
POST /notifications/send-to-tenant/:tenantId
Content-Type: application/json

{
  "id": "notification-uuid",
  "type": "warning",
  "title": "Maintenance Alert",
  "message": "System maintenance scheduled for tonight at 2 AM",
  "timestamp": 1699123456789,
  "data": {
    "maintenanceWindow": "2023-11-05T02:00:00Z"
  }
}
```

### Broadcast to All Users

```http
POST /notifications/send
Content-Type: application/json

{
  "id": "notification-uuid",
  "type": "error",
  "title": "System Alert",
  "message": "Emergency maintenance in progress",
  "timestamp": 1699123456789
}
```

## 🔧 Server-Side Integration

### From API Routes

```typescript
// In any Elysia router
import { NotificationSocketServer } from '@workspace/socket-io/server';

// Get reference to notification server (passed as parameter)
const sendNotification = async (notificationServer: NotificationSocketServer) => {
  await notificationServer.sendToUser('user-id', {
    id: crypto.randomUUID(),
    type: 'info',
    title: 'Profile Updated',
    message: 'Your profile has been successfully updated',
    timestamp: Date.now(),
    userId: 'user-id',
    data: { section: 'profile' }
  });
};
```

### From Services

```typescript
// In a service class
class OrderService {
  constructor(private notificationServer: NotificationSocketServer) {}

  async completeOrder(orderId: string, userId: string) {
    // Complete order logic...
    
    // Send notification
    await this.notificationServer.sendToUser(userId, {
      id: crypto.randomUUID(),
      type: 'success',
      title: 'Order Completed',
      message: `Order ${orderId} has been completed`,
      timestamp: Date.now(),
      userId,
      data: { orderId, status: 'completed' }
    });
  }
}
```

### Scheduled Notifications

```typescript
// Daily summary example
const sendDailySummary = async () => {
  const users = await db.select().from(user).where(eq(user.isActive, true));
  
  for (const user of users) {
    const leadCount = await getActiveLeadCount(user.id);
    
    await notificationServer.sendToUser(user.id, {
      id: crypto.randomUUID(),
      type: 'info',
      title: 'Daily Summary',
      message: `You have ${leadCount} active leads today`,
      timestamp: Date.now(),
      userId: user.id,
      data: { leadCount, date: new Date().toISOString() }
    });
  }
};

// Run daily at 9 AM
setInterval(sendDailySummary, 24 * 60 * 60 * 1000);
```

## 🧪 Client-Side Testing

### Socket Test Page
Visit `http://localhost:3000/socket-test` to:
- Test real-time connections
- Trigger test notifications
- Monitor notification delivery
- Test delete functionality

### Manual Testing via Browser Console

```javascript
// Test notification via fetch
fetch('http://localhost:8000/notifications/send-to-user/your-user-id', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify({
    id: crypto.randomUUID(),
    type: 'info',
    title: 'Test Notification',
    message: 'This is a test from browser console',
    timestamp: Date.now()
  })
});
```

## 📝 Notification Types

### Type Definitions

```typescript
type NotificationType = 'info' | 'success' | 'warning' | 'error';

interface Notification {
  id: string;                    // Unique identifier
  type: NotificationType;        // Visual styling
  title: string;                 // Bold header text
  message: string;               // Description text
  timestamp: number;             // Unix timestamp
  userId: string;                // Target user
  tenantId?: string;             // Optional tenant
  data?: Record<string, any>;    // Custom payload
  isRead?: boolean;              // Read status
  readAt?: string;               // Read timestamp
  createdAt?: string;            // Creation timestamp
  updatedAt?: string;            // Update timestamp
}
```

### Visual Appearance

| Type | Color | Icon | Use Case |
|------|-------|------|----------|
| `info` | Blue | ℹ️ | General information, updates |
| `success` | Green | ✅ | Completed actions, achievements |
| `warning` | Yellow | ⚠️ | Important notices, alerts |
| `error` | Red | ❌ | Errors, failures, urgent issues |

## ✅ Best Practices

### 1. Use Appropriate Types
```typescript
// ✅ Good
{ type: 'success', title: 'Order Completed' }
{ type: 'error', title: 'Payment Failed' }
{ type: 'warning', title: 'Account Expiring Soon' }
{ type: 'info', title: 'New Feature Available' }

// ❌ Avoid
{ type: 'success', title: 'System Error' }  // Wrong type
{ type: 'error', title: 'Welcome!' }        // Wrong type
```

### 2. Include Relevant Data
```typescript
// ✅ Good - includes actionable data
{
  title: 'Order Shipped',
  message: 'Your order #12345 has been shipped',
  data: {
    orderId: '12345',
    trackingNumber: 'TRK789',
    estimatedDelivery: '2023-11-10'
  }
}

// ❌ Avoid - no actionable data
{
  title: 'Something happened',
  message: 'Check your account'
}
```

### 3. Clear and Concise Messages
```typescript
// ✅ Good
{
  title: 'Lead Converted',
  message: 'Lead from Miami to São Paulo has been converted'
}

// ❌ Avoid
{
  title: 'Update',
  message: 'Something changed in the system regarding your lead'
}
```

### 4. Handle Errors Gracefully
```typescript
try {
  await notificationServer.sendToUser(userId, notification);
} catch (error) {
  console.error('Failed to send notification:', error);
  // Don't let notification failures break main functionality
}
```

## 📚 Examples

### E-commerce Order Flow

```typescript
// Order placed
await notificationServer.sendToUser(userId, {
  id: crypto.randomUUID(),
  type: 'success',
  title: 'Order Placed',
  message: 'Your order #12345 has been placed successfully',
  timestamp: Date.now(),
  userId,
  data: { orderId: '12345', total: 99.99 }
});

// Payment processed
await notificationServer.sendToUser(userId, {
  id: crypto.randomUUID(),
  type: 'info',
  title: 'Payment Processed',
  message: 'Payment of $99.99 has been processed',
  timestamp: Date.now(),
  userId,
  data: { orderId: '12345', amount: 99.99 }
});

// Order shipped
await notificationServer.sendToUser(userId, {
  id: crypto.randomUUID(),
  type: 'success',
  title: 'Order Shipped',
  message: 'Your order is on its way! Track: TRK789',
  timestamp: Date.now(),
  userId,
  data: { orderId: '12345', trackingNumber: 'TRK789' }
});
```

### System Maintenance

```typescript
// Maintenance warning (24 hours before)
await notificationServer.broadcast({
  id: crypto.randomUUID(),
  type: 'warning',
  title: 'Scheduled Maintenance',
  message: 'System maintenance scheduled for tomorrow at 2 AM EST',
  timestamp: Date.now(),
  data: { maintenanceDate: '2023-11-05T02:00:00Z' }
});

// Maintenance starting
await notificationServer.broadcast({
  id: crypto.randomUUID(),
  type: 'error',
  title: 'Maintenance in Progress',
  message: 'System is currently under maintenance. Expected duration: 2 hours',
  timestamp: Date.now(),
  data: { expectedDuration: 120 }
});

// Maintenance completed
await notificationServer.broadcast({
  id: crypto.randomUUID(),
  type: 'success',
  title: 'Maintenance Complete',
  message: 'System maintenance has been completed successfully',
  timestamp: Date.now()
});
```

### User Activity

```typescript
// Welcome new user
await notificationServer.sendToUser(newUserId, {
  id: crypto.randomUUID(),
  type: 'success',
  title: 'Welcome!',
  message: 'Your account has been created successfully',
  timestamp: Date.now(),
  userId: newUserId,
  data: { accountType: 'premium' }
});

// Profile completion reminder
await notificationServer.sendToUser(userId, {
  id: crypto.randomUUID(),
  type: 'info',
  title: 'Complete Your Profile',
  message: 'Add a profile picture and bio to get started',
  timestamp: Date.now(),
  userId,
  data: { completionPercentage: 60 }
});
```

## 🔍 Debugging

### Check Connection Status
```javascript
// In browser console
console.log('Socket connected:', socket.connected);
console.log('User ID:', userId);
```

### Monitor API Logs
```bash
# API server logs show notification delivery
Notification sent to user U3vqPrQWcUgU06Pwzw8vLCZ8GoxY5ndx: Lead Converted
```

### Test Endpoints
```bash
# Test API health
curl http://localhost:8000/health

# Test Socket.IO server
curl http://localhost:8001/socket.io/
```

## 🚀 Advanced Usage

### Conditional Notifications

```typescript
const sendConditionalNotification = async (userId: string, event: string) => {
  const userPrefs = await getUserNotificationPreferences(userId);
  
  if (userPrefs.emailNotifications && event === 'order_shipped') {
    await notificationServer.sendToUser(userId, {
      id: crypto.randomUUID(),
      type: 'info',
      title: 'Order Shipped',
      message: 'Check your email for tracking details',
      timestamp: Date.now(),
      userId,
      data: { channel: 'email' }
    });
  }
};
```

### Batch Notifications

```typescript
const sendBatchNotifications = async (userIds: string[], notification: Omit<Notification, 'userId'>) => {
  const promises = userIds.map(userId => 
    notificationServer.sendToUser(userId, { ...notification, userId })
  );
  
  await Promise.allSettled(promises);
};
```

---

## 📞 Support

For issues or questions:
- Check the Socket Test Page: `http://localhost:3000/socket-test`
- Monitor API logs for delivery confirmation
- Verify database entries in the `notification` table
- Test Socket.IO connection status

The notification system is designed to be reliable and flexible - notifications are persisted in the database and delivered in real-time when users are online.