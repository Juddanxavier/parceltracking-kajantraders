/** @format */

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  useRoleAccess,
  type UserRole,
  type Permission,
} from '@/hooks/use-role-access';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Button } from '@workspace/ui/components/button';
import { AlertTriangle, Lock, Mail } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
  requiredPermission?: Permission;
  tenantId?: string;
  fallbackPath?: string;
  showFallback?: boolean;
}

export function ProtectedRoute({
  children,
  requiredRole,
  requiredPermission,
  tenantId,
  fallbackPath = '/sign-in',
  showFallback = true,
}: ProtectedRouteProps) {
  const { user, loading, hasRole, hasPermission } = useRoleAccess();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.push(fallbackPath);
      return;
    }

    // Check if user account is active
    if (!user.isActive) {
      if (showFallback) return; // Show inactive account message
      router.push('/account-inactive');
      return;
    }

    // Check role requirement
    if (requiredRole && !hasRole(requiredRole)) {
      if (showFallback) return; // Show insufficient permissions message
      router.push('/unauthorized');
      return;
    }

    // Check permission requirement
    if (
      requiredPermission &&
      !hasPermission(requiredPermission, undefined, tenantId)
    ) {
      if (showFallback) return; // Show insufficient permissions message
      router.push('/unauthorized');
      return;
    }
  }, [
    user,
    loading,
    hasRole,
    hasPermission,
    requiredRole,
    requiredPermission,
    tenantId,
    router,
    fallbackPath,
    showFallback,
  ]);

  // Show loading state
  if (loading) {
    return (
      <div className='flex items-center justify-center min-h-screen'>
        <div className='animate-spin rounded-full h-8 w-8 border-b-2 border-primary'></div>
      </div>
    );
  }

  // Show authentication required
  if (!user) {
    if (!showFallback) return null;

    return (
      <div className='flex items-center justify-center min-h-screen p-4'>
        <Card className='w-full max-w-md'>
          <CardHeader className='text-center'>
            <Lock className='w-12 h-12 mx-auto text-muted-foreground mb-4' />
            <CardTitle>Authentication Required</CardTitle>
            <CardDescription>
              You need to sign in to access this page.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => router.push(fallbackPath)}
              className='w-full'>
              Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show inactive account message
  if (!user.isActive) {
    if (!showFallback) return null;

    return (
      <div className='flex items-center justify-center min-h-screen p-4'>
        <Card className='w-full max-w-md'>
          <CardHeader className='text-center'>
            <AlertTriangle className='w-12 h-12 mx-auto text-orange-500 mb-4' />
            <CardTitle>Account Inactive</CardTitle>
            <CardDescription>
              Your account has been deactivated. Please contact an administrator
              for assistance.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => router.push('/contact-support')}
              className='w-full'
              variant='outline'>
              Contact Support
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show email verification required for sensitive operations
  if (
    requiredPermission &&
    requiredPermission !== 'read' &&
    !user.emailVerified
  ) {
    if (!showFallback) return null;

    return (
      <div className='flex items-center justify-center min-h-screen p-4'>
        <Card className='w-full max-w-md'>
          <CardHeader className='text-center'>
            <Mail className='w-12 h-12 mx-auto text-blue-500 mb-4' />
            <CardTitle>Email Verification Required</CardTitle>
            <CardDescription>
              You need to verify your email address to perform this action.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => router.push('/verify-email')}
              className='w-full'>
              Verify Email
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show insufficient permissions
  if (requiredRole && !hasRole(requiredRole)) {
    if (!showFallback) return null;

    return (
      <div className='flex items-center justify-center min-h-screen p-4'>
        <Card className='w-full max-w-md'>
          <CardHeader className='text-center'>
            <Lock className='w-12 h-12 mx-auto text-red-500 mb-4' />
            <CardTitle>Insufficient Permissions</CardTitle>
            <CardDescription>
              You don't have the required {requiredRole} role to access this
              page.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => router.back()}
              className='w-full'
              variant='outline'>
              Go Back
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show permission denied
  if (
    requiredPermission &&
    !hasPermission(requiredPermission, undefined, tenantId)
  ) {
    if (!showFallback) return null;

    return (
      <div className='flex items-center justify-center min-h-screen p-4'>
        <Card className='w-full max-w-md'>
          <CardHeader className='text-center'>
            <Lock className='w-12 h-12 mx-auto text-red-500 mb-4' />
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              You don't have permission to perform this action.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => router.back()}
              className='w-full'
              variant='outline'>
              Go Back
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Render protected content
  return <>{children}</>;
}

// Convenience components for common protection patterns
export function AdminRoute({
  children,
  ...props
}: Omit<ProtectedRouteProps, 'requiredRole'>) {
  return (
    <ProtectedRoute requiredRole='admin' {...props}>
      {children}
    </ProtectedRoute>
  );
}

export function ModeratorRoute({
  children,
  ...props
}: Omit<ProtectedRouteProps, 'requiredRole'>) {
  return (
    <ProtectedRoute requiredRole='moderator' {...props}>
      {children}
    </ProtectedRoute>
  );
}

export function WriteProtectedRoute({
  children,
  ...props
}: Omit<ProtectedRouteProps, 'requiredPermission'>) {
  return (
    <ProtectedRoute requiredPermission='write' {...props}>
      {children}
    </ProtectedRoute>
  );
}
