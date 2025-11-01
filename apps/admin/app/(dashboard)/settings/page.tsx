/** @format */

import { AdminLayout } from '@/components/admin-layout';

export default function SettingsPage() {
  return (
    <AdminLayout>
      <div className='space-y-6'>
        <div>
          <h2 className='text-3xl font-bold tracking-tight'>Settings</h2>
          <p className='text-muted-foreground'>
            Configure your application settings
          </p>
        </div>

        <div className='grid gap-6'>
          <div className='rounded-lg border bg-card p-6'>
            <h3 className='text-lg font-semibold mb-4'>General Settings</h3>
            <div className='space-y-4'>
              <div>
                <label className='text-sm font-medium'>Application Name</label>
                <input
                  type='text'
                  className='mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
                  defaultValue='Admin Panel'
                />
              </div>
              <div>
                <label className='text-sm font-medium'>Description</label>
                <textarea
                  className='mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
                  rows={3}
                  defaultValue='A modern admin panel for managing your application'
                />
              </div>
            </div>
          </div>

          <div className='rounded-lg border bg-card p-6'>
            <h3 className='text-lg font-semibold mb-4'>Theme Settings</h3>
            <p className='text-muted-foreground'>
              Use the theme toggle in the header to switch between light and
              dark modes.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
