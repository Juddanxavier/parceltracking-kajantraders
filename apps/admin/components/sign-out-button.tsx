/** @format */

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Loader2 } from 'lucide-react';
import { Button } from '@workspace/ui/components/button';
import { auth } from '../lib/auth';

export function SignOutButton() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleSignOut = async () => {
    setIsLoading(true);

    try {
      await auth.signOut();
      // Force a hard refresh to clear any cached data
      window.location.href = '/sign-in';
    } catch (error) {
      console.error('Sign out error:', error);
      // Even if there's an error, redirect to sign-in page
      window.location.href = '/sign-in';
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant='ghost'
      size='sm'
      onClick={handleSignOut}
      disabled={isLoading}
      className='gap-2 text-destructive hover:text-destructive hover:bg-destructive/10'>
      {isLoading ? (
        <Loader2 className='h-4 w-4 animate-spin' />
      ) : (
        <LogOut className='h-4 w-4' />
      )}
      {isLoading ? 'Signing out...' : 'Sign out'}
    </Button>
  );
}
