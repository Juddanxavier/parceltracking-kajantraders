/** @format */

import { Elysia } from 'elysia';
import { auth } from '../auth';
import { logger } from '../utils/logger';
import type {
  AuthSession,
  AuthenticatedUser,
  validateSession,
} from '../http/plugins/better-auth';

// Session validation with enhanced security checks
export const validateSessionSecurity = async (
  session: AuthSession | null,
  correlationId?: string
): Promise<{ isValid: boolean; reason?: string }> => {
  if (!session) {
    return { isValid: false, reason: 'No session provided' };
  }

  // Check if user is active
  if (!session.user.isActive) {
    logger.warn('Inactive user attempted access', {
      userId: session.user.id,
      correlationId,
    });
    return { isValid: false, reason: 'User account is inactive' };
  }

  // Check if email is verified for sensitive operations
  if (!session.user.emailVerified) {
    logger.warn('Unverified user attempted sensitive operation', {
      userId: session.user.id,
      correlationId,
    });
    return { isValid: false, reason: 'Email verification required' };
  }

  // Check session expiration (better-auth handles this internally)
  if (
    session.session?.expiresAt &&
    new Date() > new Date(session.session.expiresAt)
  ) {
    logger.warn('Expired session attempted access', {
      userId: session.user.id,
      correlationId,
    });
    return { isValid: false, reason: 'Session expired' };
  }

  return { isValid: true };
};

// Enhanced role checking with audit logging
export const checkUserRole = (
  user: AuthenticatedUser,
  requiredRoles: string | string[],
  correlationId?: string
): boolean => {
  const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
  const hasRole = roles.includes(user.role);

  if (!hasRole) {
    logger.warn('Role access denied', {
      userId: user.id,
      userRole: user.role,
      requiredRoles: roles,
      correlationId,
    });
  }

  return hasRole;
};

// Tenant isolation check
export const checkTenantAccess = (
  user: AuthenticatedUser,
  targetTenantId?: string,
  correlationId?: string
): boolean => {
  // Global admin can access any tenant
  if (user.role === 'admin') {
    return true;
  }

  // If no target tenant specified, allow access
  if (!targetTenantId) {
    return true;
  }

  // User must be in the same tenant
  const hasAccess = user.tenantId === targetTenantId;

  if (!hasAccess) {
    logger.warn('Tenant access denied', {
      userId: user.id,
      userTenantId: user.tenantId,
      targetTenantId,
      correlationId,
    });
  }

  return hasAccess;
};

// Session refresh middleware
export const sessionRefreshMiddleware = new Elysia({
  name: 'session-refresh',
}).derive(async ({ request: { headers }, store }) => {
  const correlationId = (store as any).correlationId;

  try {
    const session = await auth.api.getSession({ headers });

    if (session?.session?.expiresAt) {
      // Check if session needs refresh (within 1 hour of expiry)
      const expiresAt = new Date(session.session.expiresAt);
      const now = new Date();
      const oneHour = 60 * 60 * 1000;

      if (expiresAt.getTime() - now.getTime() < oneHour) {
        logger.info(
          'Session approaching expiry, will be refreshed by better-auth',
          {
            userId: session.user.id,
            expiresAt: expiresAt.toISOString(),
            correlationId,
          }
        );
      }
    }
  } catch (error) {
    logger.error('Session refresh check error', { error, correlationId });
  }

  return {};
});

// Audit logging middleware for sensitive operations
export const auditLogMiddleware = new Elysia({ name: 'audit-log' }).derive(
  async ({ request, store }) => {
    const correlationId = (store as any).correlationId;
    const session = (store as any).session as AuthSession | null;

    // Log sensitive operations
    const sensitiveEndpoints = [
      '/users',
      '/admin',
      '/settings',
      '/lifecycle',
      '/cleanup',
    ];

    const isSensitive = sensitiveEndpoints.some((endpoint) =>
      request.url.includes(endpoint)
    );

    if (isSensitive && session) {
      logger.info('Sensitive operation accessed', {
        userId: session.user.id,
        role: session.user.role,
        tenantId: session.user.tenantId,
        endpoint: request.url,
        method: request.method,
        correlationId,
      });
    }

    return {};
  }
);

// Rate limiting per user
export const userRateLimitMiddleware = new Elysia({
  name: 'user-rate-limit',
}).derive(async ({ store }) => {
  const session = (store as any).session as AuthSession | null;

  if (session) {
    // Different rate limits based on user role
    const rateLimits = {
      admin: 1000, // 1000 requests per hour
      moderator: 500, // 500 requests per hour
      user: 100, // 100 requests per hour
    };

    const userLimit =
      rateLimits[session.user.role as keyof typeof rateLimits] || 100;

    // Store rate limit info for potential use by rate limiting middleware
    return {
      userRateLimit: userLimit,
      userId: session.user.id,
    };
  }

  return {};
});

// Combined authentication middleware
export const enhancedAuthMiddleware = new Elysia({ name: 'enhanced-auth' })
  .use(sessionRefreshMiddleware)
  .use(auditLogMiddleware)
  .use(userRateLimitMiddleware);

// Utility functions for manual session validation
export const AuthUtils = {
  validateSession: validateSessionSecurity,
  checkRole: checkUserRole,
  checkTenant: checkTenantAccess,

  // Get session with validation
  async getValidatedSession(
    headers: Headers,
    correlationId?: string
  ): Promise<AuthSession | null> {
    try {
      const session = await auth.api.getSession({ headers });

      if (!session) {
        return null;
      }

      const validation = await validateSessionSecurity(
        session as AuthSession,
        correlationId
      );

      if (!validation.isValid) {
        logger.warn('Session validation failed', {
          reason: validation.reason,
          correlationId,
        });
        return null;
      }

      return session as AuthSession;
    } catch (error) {
      logger.error('Session validation error', { error, correlationId });
      return null;
    }
  },

  // Check if user has permission for operation
  hasPermission(
    user: AuthenticatedUser,
    operation: 'read' | 'write' | 'delete' | 'admin',
    resource?: string,
    tenantId?: string
  ): boolean {
    // Admin has all permissions
    if (user.role === 'admin') {
      return true;
    }

    // Moderator has read/write permissions within their tenant
    if (user.role === 'moderator') {
      if (operation === 'admin') {
        return false;
      }

      if (tenantId && user.tenantId !== tenantId) {
        return false;
      }

      return true;
    }

    // Regular user has limited permissions
    if (user.role === 'user') {
      if (operation === 'admin' || operation === 'delete') {
        return false;
      }

      // Can only access their own tenant's resources
      if (tenantId && user.tenantId !== tenantId) {
        return false;
      }

      return operation === 'read';
    }

    return false;
  },
};
