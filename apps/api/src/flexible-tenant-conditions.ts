/** @format */

import { eq, and, or, inArray } from 'drizzle-orm';
import { lead } from './db/schema/leads';

interface AuthSession {
  user: {
    id: string;
    role: string;
    tenantId?: string;
  };
}

// Original restrictive version (current implementation)
export const buildRestrictiveLeadConditions = (
  session: AuthSession,
  leadId?: string,
  includeArchived?: boolean
) => {
  const conditions = [eq(lead.isDeleted, false)];

  // Add tenant filter if tenantId exists
  if (session.user.tenantId) {
    conditions.push(eq(lead.tenantId, session.user.tenantId));
  }

  if (leadId) {
    conditions.push(eq(lead.id, leadId));
  }

  if (includeArchived !== undefined) {
    conditions.push(eq(lead.isArchived, includeArchived));
  }

  // For non-admin users, also filter by userId
  if (session.user.role !== 'admin') {
    conditions.push(eq(lead.userId, session.user.id));
  }

  return conditions;
};

// Flexible version with different access levels
export const buildFlexibleLeadConditions = (
  session: AuthSession,
  leadId?: string,
  includeArchived?: boolean
) => {
  const conditions = [eq(lead.isDeleted, false)];

  if (leadId) {
    conditions.push(eq(lead.id, leadId));
  }

  if (includeArchived !== undefined) {
    conditions.push(eq(lead.isArchived, includeArchived));
  }

  // Different access levels based on user role and tenant
  if (session.user.role === 'admin') {
    // Admin users can see leads based on their tenant access
    if (session.user.tenantId) {
      // Check if user has global tenant (GLOBAL code)
      // This would need to be determined by checking the tenant code
      // For now, we'll assume global tenant ID allows access to all

      // If not global admin, restrict to their tenant
      conditions.push(eq(lead.tenantId, session.user.tenantId));
    }
    // If admin has no tenant, they can see all leads (super admin)
  } else {
    // Regular users can only see their own leads
    conditions.push(eq(lead.userId, session.user.id));

    // And only from their tenant if they have one
    if (session.user.tenantId) {
      conditions.push(eq(lead.tenantId, session.user.tenantId));
    }
  }

  return conditions;
};

// Most permissive version - for testing or single-tenant setups
export const buildPermissiveLeadConditions = (
  session: AuthSession,
  leadId?: string,
  includeArchived?: boolean
) => {
  const conditions = [eq(lead.isDeleted, false)];

  if (leadId) {
    conditions.push(eq(lead.id, leadId));
  }

  if (includeArchived !== undefined) {
    conditions.push(eq(lead.isArchived, includeArchived));
  }

  // Only restrict non-admin users to their own leads
  if (session.user.role !== 'admin') {
    conditions.push(eq(lead.userId, session.user.id));
  }

  // No tenant restrictions - admin can see all, users see their own

  return conditions;
};

// Role-based access with tenant awareness
export const buildRoleBasedLeadConditions = (
  session: AuthSession,
  leadId?: string,
  includeArchived?: boolean,
  globalTenantId?: string // Pass the global tenant ID if available
) => {
  const conditions = [eq(lead.isDeleted, false)];

  if (leadId) {
    conditions.push(eq(lead.id, leadId));
  }

  if (includeArchived !== undefined) {
    conditions.push(eq(lead.isArchived, includeArchived));
  }

  // Role-based access control
  switch (session.user.role) {
    case 'admin':
      // Global admin can see everything
      if (session.user.tenantId === globalTenantId) {
        // No additional restrictions for global admin
      } else if (session.user.tenantId) {
        // Tenant admin can see all leads from their tenant
        conditions.push(eq(lead.tenantId, session.user.tenantId));
      }
      break;

    case 'moderator':
      // Moderators can see all leads from their tenant
      if (session.user.tenantId) {
        conditions.push(eq(lead.tenantId, session.user.tenantId));
      } else {
        // If no tenant, can only see own leads
        conditions.push(eq(lead.userId, session.user.id));
      }
      break;

    default: // 'user' or any other role
      // Regular users can only see their own leads
      conditions.push(eq(lead.userId, session.user.id));
      break;
  }

  return conditions;
};
