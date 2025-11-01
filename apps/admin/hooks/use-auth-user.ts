/** @format */

'use client';

import { auth } from '@/lib/auth';
import { useEffect, useState } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  tenantId?: string;
}

export const useAuthUser = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getUser = async () => {
      try {
        setLoading(true);
        const session = await auth.getSession();
        if (session?.data?.user) {
          setUser({
            id: session.data.user.id,
            email: session.data.user.email,
            name: session.data.user.name || undefined,
            image: session.data.user.image || undefined,
            tenantId: session.data.user.tenantId || undefined,
          });
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error('Failed to get user session:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    getUser();
  }, []);

  return { user, loading };
};
