/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { getUser } from '@/lib/getSession';
import { LeadsPageClient } from './leads-client';

// Force dynamic rendering since we use headers()
export const dynamic = 'force-dynamic';

export default async function LeadsPage() {
  const user = await getUser();

  return (
    <AdminLayout>
      <LeadsPageClient />
    </AdminLayout>
  );
}
