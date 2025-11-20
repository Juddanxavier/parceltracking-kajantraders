/** @format */

import Elysia from 'elysia';
import { auth } from '../../auth';
import { logger } from '../../utils/logger';

// Enhanced session interface with proper typing
export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  image?: string;
  role: string;
  tenantId?: string;
  isActive: boolean;
  emailVerified: boolean;
}

export interface AuthSession {
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
    token: string;
    ipAddress?: string;
    userAgent?: string;
  };
  user: AuthenticatedUser;
}

// Role hierarchy for permission checking
const ROLE_HIERARCHY = {
  admin: 3,
  moderator: 2,
  user: 1,
} as const;

type UserRole = keyof typeof ROLE_HIERARCHY;

// Helper function to validate session and return typed session
export const validateSession = async (
  headers: Headers
): Promise<AuthSession | null> => {
  try {
    const session = await auth.api.getSession({ headers });

    if (!session?.user) {
      return null;
    }

    // Validate user is active
    if (!session.user.isActive) {
      logger.warn('Inactive user attempted access', {
        userId: session.user.id,
      });
      return null;
    }

    return session as AuthSession;
  } catch (error) {
    logger.error('Session validation error', error);
    return null;
  }
};

// Helper function to check role permissions
export const hasRolePermission = (
  userRole: string,
  requiredRole: UserRole
): boolean => {
  const userLevel = ROLE_HIERARCHY[userRole as UserRole] || 0;
  const requiredLevel = ROLE_HIERARCHY[requiredRole];
  return userLevel >= requiredLevel;
};

// Helper function to check tenant access
export const hasTenantAccess = (
  session: AuthSession,
  targetTenantId?: string
): boolean => {
  // Global admin can access any tenant
  if (session.user.role === 'admin') {
    return true;
  }

  // If no target tenant specified, allow access
  if (!targetTenantId) {
    return true;
  }

  // User must be in the same tenant
  return session.user.tenantId === targetTenantId;
};

export const betterAuthPlugins = new Elysia({ name: 'better-auth' })
  .mount(auth.handler)
  .derive(async ({ request: { headers }, store }) => {
    const session = await validateSession(headers);
    const correlationId = (store as any).correlationId;

    // Log authentication attempts for security monitoring
    if (session) {
      logger.debug('Authenticated request', {
        userId: session.user.id,
        role: session.user.role,
        tenantId: session.user.tenantId,
        correlationId,
      });
    }

    return {
      session,
      user: session?.user || null,
    };
  })
  .macro({
    requireAuth: {
      async resolve({ session, set, store }) {
        const correlationId = (store as any).correlationId;

        if (!session) {
          logger.warn('Unauthorized access attempt', { correlationId });
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }
        return {};
      },
    },
    requireAdmin: {
      async resolve({ session, set, store }) {
        const correlationId = (store as any).correlationId;

        if (!session) {
          logger.warn('Unauthorized admin access attempt', { correlationId });
          set.status = 401;
          return { success: false, error: 'Unauthorized', status: 401 };
        }

        if (!hasRolePermission(session.user.role, 'admin')) {
          logger.warn('Insufficient permissions for admin access', {
            userId: session.user.id,
            role: session.user.role,
            correlationId,
          });
          set.status = 403;
          return {
            success: false,
            error: 'Admin access required',
            status: 403,
          };
        }

        return {};
      },
    },
  });

// Cached schema for OpenAPI generation
let _schema: ReturnType<typeof auth.api.generateOpenAPISchema> | null = null;
const getSchema = async () => {
  if (!_schema) {
    _schema = auth.api.generateOpenAPISchema();
  }
  return _schema;
};

export const OpenAPI = {
  getPaths: async (prefix = '/auth') => {
    const { paths } = await getSchema();
    const reference: typeof paths = Object.create(null);

    for (const path of Object.keys(paths)) {
      const key = prefix + path;
      reference[key] = paths[path];

      for (const method of Object.keys(paths[path])) {
        const operation = (reference[key] as any)[method];
        operation.tags = ['Authentication'];
      }
    }

    return reference;
  },

  getComponents: async () => {
    const { components } = await getSchema();
    return components;
  },
} as const;
