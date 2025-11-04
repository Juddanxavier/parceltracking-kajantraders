/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { DashboardClient } from './dashboard-client';
import { getUser } from '@/lib/getSession';

export default async function DashboardPage() {
  const user = await getUser();
  return (
    <AdminLayout>
      <div className='flex flex-col gap-4 p-4 lg:gap-6 lg:p-6'>
        <div className='flex items-center'>
          <h1 className='text-lg font-semibold md:text-2xl'>Dashboard</h1>
        </div>
        <DashboardClient />
      </div>
    </AdminLayout>
  );
}
