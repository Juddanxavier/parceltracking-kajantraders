/** @format */

'use client';

import { useAuthUser } from './use-auth-user';

export type UserRole = 'user' | 'moderator' | 'admin';
export type Permission = 'read' | 'write' | 'delete' | 'admin';

// Role hierarchy for permission checking
const ROLE_HIERARCHY = {
  admin: 3,
  moderator: 2,
  user: 1,
} as const;

export const useRoleAccess = () => {
  const { user, loading } = useAuthUser();

  const hasRole = (requiredRole: UserRole): boolean => {
    if (!user) return false;

    const userLevel = ROLE_HIERARCHY[user.role as UserRole] || 0;
    const requiredLevel = ROLE_HIERARCHY[requiredRole];

    return userLevel >= requiredLevel;
  };

  const hasPermission = (
    permission: Permission,
    resource?: string,
    tenantId?: string
  ): boolean => {
    if (!user) return false;

    // Check if user is active and verified for sensitive operations
    if (!user.isActive) return false;
    if (permission !== 'read' && !user.emailVerified) return false;

    // Admin has all permissions
    if (user.role === 'admin') {
      return true;
    }

    // Moderator has read/write permissions within their tenant
    if (user.role === 'moderator') {
      if (permission === 'admin') {
        return false;
      }

      // Check tenant access
      if (tenantId && user.tenantId !== tenantId) {
        return false;
      }

      return true;
    }

    // Regular user has limited permissions
    if (user.role === 'user') {
      if (permission === 'admin' || permission === 'delete') {
        return false;
      }

      // Can only access their own tenant's resources
      if (tenantId && user.tenantId !== tenantId) {
        return false;
      }

      return permission === 'read';
    }

    return false;
  };

  const canAccessRoute = (route: string): boolean => {
    if (!user) return false;

    // Define route permissions
    const routePermissions: Record<
      string,
      { role?: UserRole; permission?: Permission }
    > = {
      '/dashboard': { permission: 'read' },
      '/leads': { permission: 'read' },
      '/shipments': { permission: 'read' },
      '/notifications': { permission: 'read' },
      '/settings': { role: 'moderator' },
      '/users': { role: 'admin' },
      '/admin': { role: 'admin' },
    };

    const routeConfig = routePermissions[route];
    if (!routeConfig) return true; // Allow access to undefined routes

    if (routeConfig.role) {
      return hasRole(routeConfig.role);
    }

    if (routeConfig.permission) {
      return hasPermission(routeConfig.permission);
    }

    return true;
  };

  const getRoleDisplayName = (): string => {
    if (!user) return 'Guest';
    return user.role.charAt(0).toUpperCase() + user.role.slice(1);
  };

  const canManageUsers = (): boolean => {
    return hasRole('admin');
  };

  const canManageLeads = (): boolean => {
    return hasRole('moderator');
  };

  const canManageShipments = (): boolean => {
    return hasRole('moderator');
  };

  const canViewAnalytics = (): boolean => {
    return hasRole('moderator');
  };

  const canAccessSettings = (): boolean => {
    return hasRole('moderator');
  };

  return {
    user,
    loading,
    hasRole,
    hasPermission,
    canAccessRoute,
    getRoleDisplayName,
    canManageUsers,
    canManageLeads,
    canManageShipments,
    canViewAnalytics,
    canAccessSettings,
    isAdmin: hasRole('admin'),
    isModerator: hasRole('moderator'),
    isUser: user?.role === 'user',
  };
};
