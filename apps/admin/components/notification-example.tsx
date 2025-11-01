/** @format */

'use client';

import { Button } from '@workspace/ui/components/button';
import { NotificationBell, NotificationProvider } from '@workspace/ui';
import { useState } from 'react';

export const NotificationExample = () => {
  const [userId] = useState('user-123'); // In real app, get from auth
  const [tenantId] = useState('tenant-456'); // In real app, get from auth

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
          userId,
          tenantId,
        }),
      });
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  };

  const sendUserNotification = async () => {
    try {
      await fetch(
        `http://localhost:8000/notifications/send-to-user/${userId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: crypto.randomUUID(),
            type: 'info',
            title: 'Personal notification',
            message: 'This notification is sent only to you',
            timestamp: Date.now(),
            userId,
            tenantId,
          }),
        }
      );
    } catch (error) {
      console.error('Failed to send user notification:', error);
    }
  };

  const sendTenantNotification = async () => {
    try {
      await fetch(
        `http://localhost:8000/notifications/send-to-tenant/${tenantId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: crypto.randomUUID(),
            type: 'success',
            title: 'Tenant notification',
            message: 'This notification is sent to all users in your tenant',
            timestamp: Date.now(),
            tenantId,
          }),
        }
      );
    } catch (error) {
      console.error('Failed to send tenant notification:', error);
    }
  };

  return (
    <NotificationProvider>
      <div className='p-6 space-y-4'>
        <div className='flex items-center justify-between'>
          <h2 className='text-2xl font-bold'>Notification System Demo</h2>
          <NotificationBell
            wsUrl='ws://localhost:8000/ws/notifications'
            userId={userId}
            tenantId={tenantId}
          />
        </div>

        <div className='grid grid-cols-2 gap-4'>
          <div className='space-y-2'>
            <h3 className='font-semibold'>Broadcast Notifications</h3>
            <div className='space-y-2'>
              <Button
                onClick={() => sendTestNotification('info')}
                variant='outline'>
                Send Info
              </Button>
              <Button
                onClick={() => sendTestNotification('success')}
                variant='outline'>
                Send Success
              </Button>
              <Button
                onClick={() => sendTestNotification('warning')}
                variant='outline'>
                Send Warning
              </Button>
              <Button
                onClick={() => sendTestNotification('error')}
                variant='outline'>
                Send Error
              </Button>
            </div>
          </div>

          <div className='space-y-2'>
            <h3 className='font-semibold'>Targeted Notifications</h3>
            <div className='space-y-2'>
              <Button onClick={sendUserNotification} variant='outline'>
                Send to User
              </Button>
              <Button onClick={sendTenantNotification} variant='outline'>
                Send to Tenant
              </Button>
            </div>
          </div>
        </div>
      </div>
    </NotificationProvider>
  );
};
