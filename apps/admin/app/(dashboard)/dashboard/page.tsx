/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { DashboardClient } from './dashboard-client';
import { getUser } from '@/lib/getSession';

export default async function DashboardPage() {
  const user = await getUser();
  return (
    <AdminLayout>
      <DashboardClient />
    </AdminLayout>
  );
}
