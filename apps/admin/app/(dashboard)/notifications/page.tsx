/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { getUser } from '@/lib/getSession';
import { NotificationsPageClient } from './notifications-client';

// Force dynamic rendering since we use headers()
export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const user = await getUser();

  return (
    <AdminLayout>
      <NotificationsPageClient />
    </AdminLayout>
  );
}
