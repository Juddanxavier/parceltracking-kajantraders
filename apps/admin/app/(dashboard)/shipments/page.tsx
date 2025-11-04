/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { getUser } from '@/lib/getSession';
import { ShipmentsPageClient } from './shipments-client';

export default async function ShipmentsPage() {
  const user = await getUser();

  return (
    <AdminLayout>
      <ShipmentsPageClient />
    </AdminLayout>
  );
}
