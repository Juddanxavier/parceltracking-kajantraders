/** @format */

'use client';

import { useNotificationSocket } from '@workspace/socket-io';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@workspace/ui';
import { useAuthUser } from '@/hooks/use-auth-user';

export default function SocketTestPage() {
  const { user } = useAuthUser();

  const {
    socket,
    isConnected,
    notifications,
    unreadCount,
    connect,
    disconnect,
    deleteNotification,
    clearAllNotifications,
  } = useNotificationSocket({
    url: 'http://localhost:8001',
    userId: user?.id,
    tenantId: user?.tenantId,
    autoConnect: true,
    onNotification: (notification) => {
      console.log('Received notification:', notification);
    },
    onError: (error) => {
      console.error('Socket error:', error);
    },
  });

  const testNotification = async () => {
    try {
      const response = await fetch('http://localhost:8000/leads', {
        credentials: 'include',
      });

      const data = await response.json();
      if (data.success && data.data.length > 0) {
        const lead = data.data[0];

        // Change lead status to trigger notification
        await fetch(`http://localhost:8000/leads/${lead.id}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            status: lead.status === 'converted' ? 'contacted' : 'converted',
          }),
        });
      }
    } catch (error) {
      console.error('Test failed:', error);
    }
  };

  return (
    <div className='container mx-auto p-6 space-y-6'>
      <h1 className='text-3xl font-bold'>Socket.IO Test</h1>

      <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
        <Card>
          <CardHeader>
            <CardTitle>Connection Status</CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex items-center gap-2'>
              <div
                className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}
              />
              <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
            </div>

            <div className='space-y-2'>
              <p>
                <strong>User ID:</strong> {user?.id || 'Not logged in'}
              </p>
              <p>
                <strong>Tenant ID:</strong> {user?.tenantId || 'None'}
              </p>
              <p>
                <strong>Socket ID:</strong> {socket?.id || 'None'}
              </p>
            </div>

            <div className='flex gap-2'>
              <Button onClick={connect} disabled={isConnected}>
                Connect
              </Button>
              <Button
                onClick={disconnect}
                disabled={!isConnected}
                variant='outline'>
                Disconnect
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notifications ({unreadCount} unread)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className='space-y-4'>
              <div className='flex gap-2'>
                <Button onClick={testNotification} disabled={!isConnected}>
                  Test Notification
                </Button>
                {notifications.length > 0 && (
                  <Button
                    onClick={clearAllNotifications}
                    variant='destructive'
                    size='sm'>
                    Clear All
                  </Button>
                )}
              </div>

              <div className='max-h-60 overflow-y-auto space-y-2'>
                {notifications.length === 0 ? (
                  <p className='text-muted-foreground'>No notifications</p>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className='p-3 border rounded-lg space-y-1'>
                      <div className='flex items-center justify-between'>
                        <div className='flex items-center gap-2'>
                          <div
                            className={`w-2 h-2 rounded-full ${
                              notification.type === 'success'
                                ? 'bg-green-500'
                                : notification.type === 'error'
                                  ? 'bg-red-500'
                                  : notification.type === 'warning'
                                    ? 'bg-yellow-500'
                                    : 'bg-blue-500'
                            }`}
                          />
                          <span className='font-medium text-sm'>
                            {notification.title}
                          </span>
                        </div>
                        <Button
                          size='sm'
                          variant='ghost'
                          onClick={() => deleteNotification(notification.id)}
                          className='h-6 w-6 p-0 text-red-500 hover:text-red-700'>
                          ×
                        </Button>
                      </div>
                      <p className='text-xs text-muted-foreground'>
                        {notification.message}
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {new Date(notification.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
