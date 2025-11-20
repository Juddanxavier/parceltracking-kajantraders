/** @format */

'use client';

import { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Button } from '@workspace/ui/components/button';
import { Badge } from '@workspace/ui/components/badge';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/components/dialog';
import {
  IconBell,
  IconBellOff,
  IconCheck,
  IconTrash,
  IconAlertCircle,
  IconInfoCircle,
  IconCircleCheck,
  IconAlertTriangle,
} from '@tabler/icons-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from '@workspace/ui';
import { api, type Notification } from '@workspace/api-client';
import { useAuthUser } from '@/hooks/use-auth-user';

export function NotificationsPageClient() {
  const { user } = useAuthUser();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [clearAllDialogOpen, setClearAllDialogOpen] = useState(false);
  const [selectedNotificationId, setSelectedNotificationId] = useState<
    string | null
  >(null);

  const fetchNotifications = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      const response = await api.notifications.get({
        query: {
          unreadOnly: false,
          limit: 100,
          page: 1,
        },
      });

      if (response.data && response.data.success) {
        const notificationsData = (response.data.data || []).map(
          (notif: any) => ({
            id: notif.id,
            type: notif.type,
            title: notif.title,
            message: notif.message,
            timestamp: new Date(notif.createdAt).getTime(),
            userId: notif.userId,
            tenantId: notif.tenantId,
            data: notif.data,
            isRead: notif.isRead,
            readAt: notif.readAt,
            createdAt: notif.createdAt,
          })
        );
        setNotifications(notificationsData);
        setUnreadCount(response.data.unreadCount || 0);
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
      toast.error('Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user?.id]);

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      const response = await api
        .notifications({ id: notificationId })
        .read.patch();

      if (response.data && response.data.success) {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        toast.success('Notification marked as read');
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
      toast.error('Failed to mark notification as read');
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const response = await api.notifications['read-all'].patch();

      if (response.data && response.data.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
        toast.success('All notifications marked as read');
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
      toast.error('Failed to mark all as read');
    }
  };

  const handleDeleteNotification = async (notificationId: string) => {
    try {
      const response = await api.notifications({ id: notificationId }).delete();

      if (response.data && response.data.success) {
        const notification = notifications.find((n) => n.id === notificationId);
        if (notification && !notification.isRead) {
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
        setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
        toast.success('Notification deleted');
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
      toast.error('Failed to delete notification');
    } finally {
      setDeleteDialogOpen(false);
      setSelectedNotificationId(null);
    }
  };

  const handleClearAll = async () => {
    try {
      const response = await api.notifications['clear-all'].delete();

      if (response.data && response.data.success) {
        setNotifications([]);
        setUnreadCount(0);
        toast.success('All notifications cleared');
      }
    } catch (error) {
      console.error('Error clearing all notifications:', error);
      toast.error('Failed to clear all notifications');
    } finally {
      setClearAllDialogOpen(false);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <IconCircleCheck className='h-5 w-5 text-green-600' />;
      case 'error':
        return <IconAlertCircle className='h-5 w-5 text-red-600' />;
      case 'warning':
        return <IconAlertTriangle className='h-5 w-5 text-yellow-600' />;
      default:
        return <IconInfoCircle className='h-5 w-5 text-blue-600' />;
    }
  };

  const getNotificationBadgeColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'error':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  return (
    <div className='space-y-6 px-4 lg:px-6'>
      {/* Header */}
      <div className='flex items-center justify-between'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>Notifications</h1>
          <p className='text-muted-foreground'>
            View and manage your notifications
          </p>
        </div>
        <div className='flex items-center gap-2'>
          {unreadCount > 0 && (
            <Button
              variant='outline'
              size='sm'
              onClick={handleMarkAllAsRead}
              disabled={loading}>
              <IconCheck className='mr-2 h-4 w-4' />
              Mark All Read
            </Button>
          )}
          {notifications.length > 0 && (
            <Button
              variant='outline'
              size='sm'
              onClick={() => setClearAllDialogOpen(true)}
              disabled={loading}>
              <IconTrash className='mr-2 h-4 w-4' />
              Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className='grid grid-cols-1 md:grid-cols-3 gap-4'>
        <Card>
          <CardHeader className='pb-3'>
            <CardDescription>Total Notifications</CardDescription>
            <CardTitle className='text-3xl'>{notifications.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className='pb-3'>
            <CardDescription>Unread</CardDescription>
            <CardTitle className='text-3xl'>{unreadCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className='pb-3'>
            <CardDescription>Read</CardDescription>
            <CardTitle className='text-3xl'>
              {notifications.length - unreadCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Notifications List */}
      <Card>
        <CardHeader>
          <CardTitle>All Notifications</CardTitle>
          <CardDescription>
            Your notification history and updates
          </CardDescription>
        </CardHeader>
        <CardContent className='p-0'>
          {loading ? (
            <div className='flex items-center justify-center py-12'>
              <div className='text-center'>
                <IconBell className='h-8 w-8 animate-pulse mx-auto mb-4 text-muted-foreground' />
                <p className='text-muted-foreground'>
                  Loading notifications...
                </p>
              </div>
            </div>
          ) : notifications.length === 0 ? (
            <div className='flex items-center justify-center py-12'>
              <div className='text-center'>
                <IconBellOff className='h-12 w-12 mx-auto mb-4 text-muted-foreground' />
                <p className='text-lg font-medium'>No notifications</p>
                <p className='text-sm text-muted-foreground mt-1'>
                  You're all caught up!
                </p>
              </div>
            </div>
          ) : (
            <ScrollArea className='h-[600px]'>
              <div className='divide-y'>
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 hover:bg-muted/50 transition-colors ${
                      !notification.isRead ? 'bg-muted/20' : ''
                    }`}>
                    <div className='flex items-start gap-4'>
                      <div className='mt-1'>
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div className='flex-1 space-y-2'>
                        <div className='flex items-start justify-between gap-4'>
                          <div className='flex-1'>
                            <div className='flex items-center gap-2 mb-1'>
                              <h4 className='font-semibold'>
                                {notification.title}
                              </h4>
                              {!notification.isRead && (
                                <Badge
                                  variant='outline'
                                  className='bg-blue-50 text-blue-700 border-blue-200'>
                                  New
                                </Badge>
                              )}
                              <Badge
                                variant='outline'
                                className={getNotificationBadgeColor(
                                  notification.type
                                )}>
                                {notification.type}
                              </Badge>
                            </div>
                            <p className='text-sm text-muted-foreground'>
                              {notification.message}
                            </p>
                            <p className='text-xs text-muted-foreground mt-2'>
                              {formatDistanceToNow(
                                new Date(notification.timestamp),
                                {
                                  addSuffix: true,
                                }
                              )}
                            </p>
                          </div>
                          <div className='flex items-center gap-2'>
                            {!notification.isRead && (
                              <Button
                                variant='ghost'
                                size='sm'
                                onClick={() =>
                                  handleMarkAsRead(notification.id)
                                }
                                title='Mark as read'>
                                <IconCheck className='h-4 w-4' />
                              </Button>
                            )}
                            <Button
                              variant='ghost'
                              size='sm'
                              onClick={() => {
                                setSelectedNotificationId(notification.id);
                                setDeleteDialogOpen(true);
                              }}
                              title='Delete notification'>
                              <IconTrash className='h-4 w-4 text-red-600' />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Notification</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this notification? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                selectedNotificationId &&
                handleDeleteNotification(selectedNotificationId)
              }
              className='bg-red-600 hover:bg-red-700'>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clear All Confirmation Dialog */}
      <Dialog open={clearAllDialogOpen} onOpenChange={setClearAllDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear All Notifications</DialogTitle>
            <DialogDescription>
              Are you sure you want to clear all notifications? This will
              permanently delete all {notifications.length} notifications. This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant='outline'
              onClick={() => setClearAllDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleClearAll}
              className='bg-red-600 hover:bg-red-700'>
              Clear All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
