/** @format */

'use client';

import { useEffect, useState } from 'react';
import { User, Mail } from 'lucide-react';
import { auth } from '../lib/auth';

interface UserData {
  id: string;
  email: string;
  name?: string;
  image?: string | null;
}

export function UserProfile() {
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const getUser = async () => {
      try {
        const session = await auth.getSession();
        if (session.data?.user) {
          setUser(session.data.user);
        }
      } catch (error) {
        console.error('Error getting user:', error);
      } finally {
        setIsLoading(false);
      }
    };

    getUser();
  }, []);

  if (isLoading) {
    return (
      <div className='flex items-center space-x-3 p-3 border-t border-sidebar-border'>
        <div className='h-8 w-8 rounded-full bg-muted animate-pulse' />
        <div className='flex-1'>
          <div className='h-3 bg-muted rounded animate-pulse mb-1' />
          <div className='h-2 bg-muted rounded animate-pulse w-2/3' />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className='flex items-center space-x-3 p-3 border-t border-sidebar-border'>
      <div className='flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground'>
        {user.image ? (
          <img
            src={user.image}
            alt={user.name || user.email}
            className='h-8 w-8 rounded-full'
          />
        ) : (
          <User className='h-4 w-4' />
        )}
      </div>
      <div className='flex-1 min-w-0'>
        <p className='text-sm font-medium text-sidebar-foreground truncate'>
          {user.name || 'Admin User'}
        </p>
        <div className='flex items-center space-x-1'>
          <Mail className='h-3 w-3 text-sidebar-foreground/60' />
          <p className='text-xs text-sidebar-foreground/60 truncate'>
            {user.email}
          </p>
        </div>
      </div>
    </div>
  );
}
