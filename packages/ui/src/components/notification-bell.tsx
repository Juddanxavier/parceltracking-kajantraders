/** @format */

'use client';

import { Bell } from 'lucide-react';
import { Button } from './button';
import { Badge } from './badge';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { ScrollArea } from './scroll-area';
import { Separator } from './separator';
import { useNotifications } from '../hooks/use-notifications';
import type { Notification } from '@workspace/api-client';
import { formatDistanceToNow } from 'date-fns';

export interface NotificationBellProps {
  wsUrl: string;
  userId?: string;
  tenantId?: string;
}

const NotificationItem = ({
  notification,
  onRemove,
}: {
  notification: Notification;
  onRemove: (id: string) => void;
}) => {
  const getTypeColor = (type: Notification['type']) => {
    switch (type) {
      case 'success':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
      case 'warning':
        return 'text-yellow-600';
      default:
        return 'text-blue-600';
    }
  };

  return (
    <div
      className='p-3 hover:bg-muted/50 cursor-pointer'
      onClick={() => onRemove(notification.id)}>
      <div className='flex items-start gap-3'>
        <div
          className={`w-2 h-2 rounded-full mt-2 ${getTypeColor(notification.type).replace('text-', 'bg-')}`}
        />
        <div className='flex-1 space-y-1'>
          <p className='text-sm font-medium'>{notification.title}</p>
          <p className='text-xs text-muted-foreground'>
            {notification.message}
          </p>
          <p className='text-xs text-muted-foreground'>
            {formatDistanceToNow(new Date(notification.timestamp), {
              addSuffix: true,
            })}
          </p>
        </div>
      </div>
    </div>
  );
};

export const NotificationBell = ({
  wsUrl,
  userId,
  tenantId,
}: NotificationBellProps) => {
  const {
    notifications,
    unreadCount,
    isConnected,
    isLoading,
    clearAllNotifications,
    deleteNotification,
  } = useNotifications({
    wsUrl,
    userId,
    tenantId,
  });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='ghost' size='icon' className='relative'>
          <Bell className='h-4 w-4' />
          {unreadCount > 0 && (
            <Badge
              variant='destructive'
              className='absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs'>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-80 p-0' align='end'>
        <div className='p-4 border-b'>
          <div className='flex items-center justify-between'>
            <h4 className='font-semibold'>Notifications</h4>
            <div className='flex items-center gap-2'>
              <div
                className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}
              />
              {unreadCount > 0 && (
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={clearAllNotifications}>
                  Clear all
                </Button>
              )}
            </div>
          </div>
        </div>
        <ScrollArea className='h-80'>
          {isLoading ? (
            <div className='p-4 text-center text-sm text-muted-foreground'>
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className='p-4 text-center text-sm text-muted-foreground'>
              No notifications
            </div>
          ) : (
            <div className='divide-y'>
              {notifications.map((notification, index) => (
                <div key={notification.id}>
                  <NotificationItem
                    notification={notification}
                    onRemove={deleteNotification}
                  />
                  {index < notifications.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};
