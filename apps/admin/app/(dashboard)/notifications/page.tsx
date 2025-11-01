/** @format */

'use client';

import { Button } from '@workspace/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';

export default function NotificationsPage() {
  const sendTestNotification = async (
    type: 'info' | 'success' | 'warning' | 'error'
  ) => {
    try {
      await fetch('http://localhost:8000/notifications/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          type,
          title: `Test ${type} notification`,
          message: `This is a test ${type} notification message`,
          timestamp: Date.now(),
          userId: 'user-123',
          tenantId: 'tenant-456',
        }),
      });
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  };

  const sendUserNotification = async () => {
    try {
      await fetch('http://localhost:8000/notifications/send-to-user/user-123', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          type: 'info',
          title: 'Personal notification',
          message: 'This notification is sent only to you',
          timestamp: Date.now(),
          userId: 'user-123',
          tenantId: 'tenant-456',
        }),
      });
    } catch (error) {
      console.error('Failed to send user notification:', error);
    }
  };

  const sendTenantNotification = async () => {
    try {
      await fetch(
        'http://localhost:8000/notifications/send-to-tenant/tenant-456',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: crypto.randomUUID(),
            type: 'success',
            title: 'Tenant notification',
            message: 'This notification is sent to all users in your tenant',
            timestamp: Date.now(),
            tenantId: 'tenant-456',
          }),
        }
      );
    } catch (error) {
      console.error('Failed to send tenant notification:', error);
    }
  };

  return (
    <div className='container mx-auto p-6 space-y-6'>
      <div>
        <h1 className='text-3xl font-bold'>Notification System</h1>
        <p className='text-muted-foreground'>
          Test the real-time notification system
        </p>
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
        <Card>
          <CardHeader>
            <CardTitle>Broadcast Notifications</CardTitle>
            <CardDescription>
              Send notifications to all connected users
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <Button
              onClick={() => sendTestNotification('info')}
              variant='outline'
              className='w-full'>
              Send Info Notification
            </Button>
            <Button
              onClick={() => sendTestNotification('success')}
              variant='outline'
              className='w-full'>
              Send Success Notification
            </Button>
            <Button
              onClick={() => sendTestNotification('warning')}
              variant='outline'
              className='w-full'>
              Send Warning Notification
            </Button>
            <Button
              onClick={() => sendTestNotification('error')}
              variant='outline'
              className='w-full'>
              Send Error Notification
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Targeted Notifications</CardTitle>
            <CardDescription>
              Send notifications to specific users or tenants
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <Button
              onClick={sendUserNotification}
              variant='outline'
              className='w-full'>
              Send to Current User
            </Button>
            <Button
              onClick={sendTenantNotification}
              variant='outline'
              className='w-full'>
              Send to Current Tenant
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>How it works</CardTitle>
        </CardHeader>
        <CardContent className='space-y-2'>
          <p className='text-sm text-muted-foreground'>
            • The notification bell in the top bar shows real-time notifications
          </p>
          <p className='text-sm text-muted-foreground'>
            • Toast notifications appear automatically when messages are
            received
          </p>
          <p className='text-sm text-muted-foreground'>
            • WebSocket connection status is indicated by the colored dot in the
            notification panel
          </p>
          <p className='text-sm text-muted-foreground'>
            • Click on notifications in the bell dropdown to dismiss them
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
