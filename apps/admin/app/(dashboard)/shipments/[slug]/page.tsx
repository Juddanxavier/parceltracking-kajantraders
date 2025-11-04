/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { getUser } from '@/lib/getSession';
import { TrackingPageClient } from './tracking-client';

interface TrackingPageProps {
  params: {
    slug: string;
  };
}

export default async function TrackingPage({ params }: TrackingPageProps) {
  const user = await getUser();

  return (
    <AdminLayout>
      <TrackingPageClient slug={params.slug} />
    </AdminLayout>
  );
}
