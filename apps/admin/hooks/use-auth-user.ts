/** @format */

'use client';

import { auth } from '@/lib/auth';
import { useEffect, useState } from 'react';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  role: string;
  tenantId?: string;
  isActive: boolean;
  emailVerified: boolean;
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
          const userData = session.data.user as any;
          setUser({
            id: userData.id,
            email: userData.email,
            name: userData.name || undefined,
            image: userData.image || undefined,
            role: userData.role || 'user',
            tenantId: userData.tenantId || undefined,
            isActive: userData.isActive ?? true,
            emailVerified: userData.emailVerified ?? false,
          });
        } else {
          setUser(null);
        }
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    getUser();
  }, []);

  return { user, loading };
};
