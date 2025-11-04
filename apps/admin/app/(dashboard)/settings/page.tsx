/** @format */

'use client';

import { useState, useEffect } from 'react';
import { AdminLayout } from '@/components/admin-layout';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import { Switch } from '@workspace/ui/components/switch';
import { Badge } from '@workspace/ui/components/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@workspace/ui/components/tabs';
import { Separator } from '@workspace/ui/components/separator';

interface User {
  id: string;
  email: string;
  name?: string;
  role: 'admin' | 'staff' | 'customer';
}

export default function SettingsPage() {
  const [user, setUser] = useState<User | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Mock user data - replace with actual session data
    setUser({
      id: '1',
      email: 'admin@example.com',
      name: 'Admin User',
      role: 'admin',
    });
  }, []);

  if (!mounted || !user) {
    return null;
  }

  return (
    <AdminLayout>
      <div className='flex-1 space-y-6 p-8 pt-6'>
        <div className='flex items-center justify-between'>
          <div>
            <h2 className='text-3xl font-bold tracking-tight'>Settings</h2>
            <p className='text-muted-foreground'>
              Manage your preferences and system configuration
            </p>
          </div>
          <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
            {user.role}
          </Badge>
        </div>

        <Tabs defaultValue='general' className='space-y-4'>
          <TabsList className='grid w-full grid-cols-4'>
            <TabsTrigger value='general'>General</TabsTrigger>
            <TabsTrigger value='notifications'>Notifications</TabsTrigger>
            <TabsTrigger value='appearance'>Appearance</TabsTrigger>
            {user.role === 'admin' && (
              <TabsTrigger value='system'>System</TabsTrigger>
            )}
          </TabsList>

          <TabsContent value='general' className='space-y-4'>
            <Card>
              <CardHeader>
                <CardTitle>General Settings</CardTitle>
                <CardDescription>
                  Basic application preferences and settings
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='space-y-2'>
                  <Label htmlFor='language'>Language</Label>
                  <Select defaultValue='en'>
                    <SelectTrigger className='w-48'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='en'>English</SelectItem>
                      <SelectItem value='es'>Spanish</SelectItem>
                      <SelectItem value='fr'>French</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='timezone'>Timezone</Label>
                  <Select defaultValue='utc'>
                    <SelectTrigger className='w-48'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='utc'>UTC</SelectItem>
                      <SelectItem value='est'>Eastern Time</SelectItem>
                      <SelectItem value='pst'>Pacific Time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button>Save General Settings</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value='notifications' className='space-y-4'>
            <Card>
              <CardHeader>
                <CardTitle>Notification Preferences</CardTitle>
                <CardDescription>
                  Configure how you want to receive notifications
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='flex items-center justify-between'>
                  <div className='space-y-0.5'>
                    <Label>Email Notifications</Label>
                    <p className='text-sm text-muted-foreground'>
                      Receive notifications via email
                    </p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <div className='flex items-center justify-between'>
                  <div className='space-y-0.5'>
                    <Label>Push Notifications</Label>
                    <p className='text-sm text-muted-foreground'>
                      Receive browser push notifications
                    </p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <div className='flex items-center justify-between'>
                  <div className='space-y-0.5'>
                    <Label>Lead Assignments</Label>
                    <p className='text-sm text-muted-foreground'>
                      Get notified when leads are assigned to you
                    </p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <div className='flex items-center justify-between'>
                  <div className='space-y-0.5'>
                    <Label>Shipment Updates</Label>
                    <p className='text-sm text-muted-foreground'>
                      Receive updates on shipment status changes
                    </p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <Separator />
                <div className='space-y-2'>
                  <Label htmlFor='notification-frequency'>
                    Notification Frequency
                  </Label>
                  <Select defaultValue='realtime'>
                    <SelectTrigger className='w-48'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='realtime'>Real-time</SelectItem>
                      <SelectItem value='hourly'>Hourly digest</SelectItem>
                      <SelectItem value='daily'>Daily digest</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button>Save Notification Settings</Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value='appearance' className='space-y-4'>
            <Card>
              <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>
                  Customize the look and feel of the application
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='space-y-2'>
                  <Label htmlFor='theme'>Theme</Label>
                  <p className='text-sm text-muted-foreground'>
                    Theme selection has been simplified - using system default
                  </p>
                </div>
                <Separator />
                <div className='space-y-2'>
                  <Label>Theme Toggle Buttons</Label>
                  <p className='text-sm text-muted-foreground'>
                    Theme settings have been removed for simplicity
                  </p>
                </div>
                <Separator />
                <div className='flex items-center justify-between'>
                  <div className='space-y-0.5'>
                    <Label>Compact Mode</Label>
                    <p className='text-sm text-muted-foreground'>
                      Use a more compact layout to fit more content
                    </p>
                  </div>
                  <Switch />
                </div>
                <div className='flex items-center justify-between'>
                  <div className='space-y-0.5'>
                    <Label>Animations</Label>
                    <p className='text-sm text-muted-foreground'>
                      Enable smooth animations and transitions
                    </p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <Button>Save Appearance Settings</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {user.role === 'admin' && (
            <TabsContent value='system' className='space-y-4'>
              <Card>
                <CardHeader>
                  <CardTitle>System Configuration</CardTitle>
                  <CardDescription>
                    Administrative settings and system behavior
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className='flex items-center justify-between'>
                    <div className='space-y-0.5'>
                      <Label>Maintenance Mode</Label>
                      <p className='text-sm text-muted-foreground'>
                        Enable maintenance mode for system updates
                      </p>
                    </div>
                    <Switch />
                  </div>
                  <div className='flex items-center justify-between'>
                    <div className='space-y-0.5'>
                      <Label>Debug Mode</Label>
                      <p className='text-sm text-muted-foreground'>
                        Enable detailed logging for troubleshooting
                      </p>
                    </div>
                    <Switch />
                  </div>
                  <Separator />
                  <div className='space-y-2'>
                    <Label htmlFor='data-retention'>
                      Data Retention (days)
                    </Label>
                    <Input
                      id='data-retention'
                      type='number'
                      defaultValue='90'
                      className='w-32'
                    />
                    <p className='text-sm text-muted-foreground'>
                      How long to keep completed shipment data
                    </p>
                  </div>
                  <Button>Save System Settings</Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Data Management</CardTitle>
                  <CardDescription>
                    Backup, cleanup, and data export options
                  </CardDescription>
                </CardHeader>
                <CardContent className='space-y-4'>
                  <div className='flex items-center justify-between'>
                    <div className='space-y-0.5'>
                      <Label>Automatic Cleanup</Label>
                      <p className='text-sm text-muted-foreground'>
                        Automatically remove old data based on retention policy
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className='space-y-2'>
                    <Label htmlFor='backup-frequency'>Backup Frequency</Label>
                    <Select defaultValue='daily'>
                      <SelectTrigger className='w-48'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='hourly'>Hourly</SelectItem>
                        <SelectItem value='daily'>Daily</SelectItem>
                        <SelectItem value='weekly'>Weekly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className='flex space-x-2'>
                    <Button variant='outline'>Export All Data</Button>
                    <Button variant='outline'>Run Cleanup Now</Button>
                  </div>
                  <Button>Save Data Settings</Button>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>

        {/* Non-admin users see limited message */}
        {user.role !== 'admin' && (
          <Card>
            <CardHeader>
              <CardTitle>System Settings</CardTitle>
              <CardDescription>
                Administrative features are available to administrators only
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className='text-sm text-muted-foreground'>
                You have {user.role} access. Contact an administrator for system
                configuration changes.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}
