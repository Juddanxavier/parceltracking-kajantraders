/** @format */

import { AdminLayout } from '@/components/admin-layout';
import { getServerSession } from '@/lib/getSession';
import { api } from '@workspace/api-client';
import { notFound } from 'next/navigation';

export default async function UsersPage() {
  // ✅ Get the server session using Better Auth helper
  const session = await getServerSession();

  // ✅ Handle unauthenticated access early
  if (!session?.data?.user) return notFound();

  // ✅ Optional: role-based protection (e.g., only admin)
  if (session.data.user.role !== 'admin') {
    return (
      <AdminLayout>
        <div className='flex flex-col items-center justify-center min-h-[60vh] text-center'>
          <h2 className='text-xl font-semibold text-red-500'>Unauthorized</h2>
          <p className='text-muted-foreground mt-2'>
            You do not have permission to view this page.
          </p>
        </div>
      </AdminLayout>
    );
  }

  // ✅ Use Eden Treaty client — safe, typed API call
  const { data: health, error } = await api.health.get();

  if (error) {
    console.error('Error fetching health:', error);
  }

  return (
    <AdminLayout>
      <div className='px-4 lg:px-6 space-y-4'>
        <h1 className='text-2xl font-bold'>Users</h1>

        <div className='rounded-lg border bg-muted/30 p-4'>
          <h2 className='text-lg font-medium'>Server Health</h2>
          <pre className='mt-2 text-sm text-muted-foreground whitespace-pre-wrap'>
            {JSON.stringify(health, null, 2)}
          </pre>
        </div>

        <div className='rounded-lg border bg-muted/30 p-4'>
          <h2 className='text-lg font-medium'>Session Info</h2>
          <pre className='mt-2 text-sm text-muted-foreground whitespace-pre-wrap'>
            {JSON.stringify(session.data.user, null, 2)}
          </pre>
        </div>
      </div>
    </AdminLayout>
  );
}
