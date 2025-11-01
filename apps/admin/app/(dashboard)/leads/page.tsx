/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { getUser } from '@/lib/getSession';
import { LeadsPageClient } from './leads-client';

export default async function LeadsPage() {
  const user = await getUser();

  return (
    <AdminLayout>
      <LeadsPageClient />
    </AdminLayout>
  );
}
