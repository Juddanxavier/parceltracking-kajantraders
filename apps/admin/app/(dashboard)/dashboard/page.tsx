/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { ChartAreaInteractive } from '@/components/chart-area-interactive';
import { SectionCards } from '@/components/section-cards';
import { getUser } from '@/lib/getSession';

export default async function DashboardPage() {
  const user = await getUser();
  return (
    <AdminLayout>
      
      <SectionCards />
      <div className="px-4 lg:px-6">
                <ChartAreaInteractive /></div>
              
    </AdminLayout>
  );
}
