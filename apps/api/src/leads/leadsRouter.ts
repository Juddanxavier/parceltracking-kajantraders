/** @format */

import Elysia, { t } from 'elysia';
import {
  eq,
  and,
  or,
  desc,
  asc,
  count,
  ilike,
  inArray,
  isNotNull,
} from 'drizzle-orm';

import { db } from '../db';
import { lead, type NewLead, type LeadStatus } from '../db/schema/leads';
import { user } from '../db/schema/user';
import { tenant } from '../db/schema/tenant';
import { alias } from 'drizzle-orm/pg-core';

// Create alias for assigned user to avoid conflicts in joins
const assignedUser = alias(user, 'assigned_user');
import { betterAuthPlugins } from '../http/plugins/better-auth';
import { auth } from '../auth';
import { cleanupService, LeadLifecycleService } from '../services/cleanup';
import { logger } from '../utils/logger';

// Types for better type safety
interface AuthenticatedUser {
  id: string;
  role: string;
  tenantId?: string;
}

interface AuthSession {
  user: AuthenticatedUser;
}

// Helper function to build role-based access conditions for leads
const buildLeadConditions = (
  session: AuthSession,
  leadId?: string,
  includeArchived?: boolean
) => {
  const conditions = [eq(lead.isDeleted, false)];

  // Tenant isolation - always apply if user has tenantId
  if (session.user.tenantId) {
    conditions.push(eq(lead.tenantId, session.user.tenantId));
  }

  if (leadId) {
    conditions.push(eq(lead.id, leadId));
  }

  if (includeArchived !== undefined) {
    conditions.push(eq(lead.isArchived, includeArchived));
  }

  // Role-based access control for leads
  if (session.user.role === 'admin') {
    // Global admin: can see all leads (no additional conditions)
  } else if (session.user.role === 'moderator' && session.user.tenantId) {
    // Tenant admin: can see all leads in their tenant (tenant condition already applied above)
  } else {
    // Regular user: can see leads they created OR leads assigned to them
    const userConditions = or(
      eq(lead.userId, session.user.id), // Leads they created
      eq(lead.assignedTo, session.user.id) // Leads assigned to them
    );
    if (userConditions) {
      conditions.push(userConditions);
    }
  }

  return conditions;
};

// Helper function to check if user can assign leads
const canAssignLeads = (session: AuthSession): boolean => {
  return session.user.role === 'admin' || session.user.role === 'moderator';
};

// Helper function to check if user can update leads
const canUpdateLeads = (session: AuthSession): boolean => {
  return session.user.role === 'admin' || session.user.role === 'moderator';
};

// Helper function to build conditions for leads user can delete
const buildDeleteLeadConditions = (session: AuthSession, leadId: string) => {
  const conditions = [eq(lead.isDeleted, false), eq(lead.id, leadId)];

  // Add tenant filter if tenantId exists
  if (session.user.tenantId) {
    conditions.push(eq(lead.tenantId, session.user.tenantId));
  }

  // Role-based delete permissions
  if (session.user.role === 'admin') {
    // Global admin: can delete any lead (no additional conditions)
  } else if (session.user.role === 'moderator' && session.user.tenantId) {
    // Tenant admin: can delete any lead in their tenant (tenant condition already applied above)
  } else {
    // Regular user: can only delete leads they created
    conditions.push(eq(lead.userId, session.user.id));
  }

  return conditions;
};

// Helper function to validate session and return typed session
const validateSession = async (headers: Headers): Promise<AuthSession> => {
  const session = await auth.api.getSession({ headers });
  if (!session) {
    throw new Error('Authentication required');
  }
  return session as AuthSession;
};

// Import validation schemas
import {
  createLeadSchema,
  updateLeadSchema,
  leadStatusChangeSchema,
  leadQuerySchema,
  leadArchiveSchema,
  leadBulkOperationSchema,
  InputSanitizer,
  sanitizeRequestBody,
  sanitizeQueryParams,
  z,
} from '../validation';

export const createLeadsRouter = (notificationServer?: any) =>
  new Elysia({ prefix: '/leads' })
    .use(betterAuthPlugins)

    // Get all leads with filtering, pagination, and search
    .get(
      '/',
      async ({ query, request: { headers }, set }) => {
        // Validate and sanitize query parameters
        const validatedQuery = leadQuerySchema.parse({
          page: query.page ? parseInt(String(query.page)) : 1,
          limit: query.limit ? parseInt(String(query.limit)) : 20,
          status: query.status,
          search: query.search
            ? InputSanitizer.sanitizeSearchQuery(String(query.search))
            : undefined,
          sortBy: query.sortBy || 'createdAt',
          sortOrder: query.sortOrder || 'desc',
          archived: String(query.archived) === 'true',
        });
        try {
          const session = await validateSession(headers);

          const { page, limit, status, search, sortBy, sortOrder, archived } =
            validatedQuery;

          const offset = (page - 1) * limit;

          // Build where conditions with tenant isolation
          const conditions = buildLeadConditions(session, undefined, archived);

          if (status) {
            conditions.push(eq(lead.status, status));
          }

          if (search) {
            // Use case-insensitive search across multiple fields
            conditions.push(ilike(lead.destination, `%${search}%`));
          }

          // Build sort order with type safety
          const validSortColumns = {
            createdAt: lead.createdAt,
            updatedAt: lead.updatedAt,
            destination: lead.destination,
            origin: lead.origin,
            weight: lead.weight,
            status: lead.status,
          } as const;

          const sortColumn =
            validSortColumns[sortBy as keyof typeof validSortColumns] ||
            lead.createdAt;
          const orderBy =
            sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn);

          // Execute queries in parallel for better performance
          const [leads, totalCount] = await Promise.all([
            db
              .select({
                id: lead.id,
                userId: lead.userId,
                destination: lead.destination,
                origin: lead.origin,
                weight: lead.weight,
                status: lead.status,
                notes: lead.notes,
                tenantId: lead.tenantId,
                assignedTo: lead.assignedTo,
                isConverted: lead.isConverted,
                isArchived: lead.isArchived,
                isDeleted: lead.isDeleted,
                convertedAt: lead.convertedAt,
                deletedAt: lead.deletedAt,
                createdAt: lead.createdAt,
                updatedAt: lead.updatedAt,
                createdByUser: user.name,
                createdByEmail: user.email,
                assignedUserName: assignedUser.name,
                assignedUserEmail: assignedUser.email,
                tenantName: tenant.name,
                tenantCode: tenant.code,
              })
              .from(lead)
              .leftJoin(user, eq(lead.userId, user.id))
              .leftJoin(assignedUser, eq(lead.assignedTo, assignedUser.id))
              .leftJoin(tenant, eq(lead.tenantId, tenant.id))
              .where(and(...conditions))
              .orderBy(orderBy)
              .limit(limit)
              .offset(offset),

            db
              .select({ count: count() })
              .from(lead)
              .where(and(...conditions))
              .then((result) => result[0].count),
          ]);

          return {
            success: true,
            data: leads,
            pagination: {
              page,
              limit,
              total: totalCount,
              totalPages: Math.ceil(totalCount / limit),
            },
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error fetching leads', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        query: t.Object({
          page: t.Optional(t.Numeric({ minimum: 1, default: 1 })),
          limit: t.Optional(
            t.Numeric({ minimum: 1, maximum: 100, default: 20 })
          ),
          status: t.Optional(
            t.Union([
              t.Literal('new'),
              t.Literal('contacted'),
              t.Literal('converted'),
              t.Literal('failed'),
            ])
          ),
          search: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
          sortBy: t.Optional(
            t.Union([
              t.Literal('createdAt'),
              t.Literal('updatedAt'),
              t.Literal('destination'),
              t.Literal('origin'),
              t.Literal('weight'),
              t.Literal('status'),
            ])
          ),
          sortOrder: t.Optional(t.Union([t.Literal('asc'), t.Literal('desc')])),
          archived: t.Optional(t.Boolean()),
        }),
        detail: {
          tags: ['leads'],
          summary: 'Get all leads with filtering and pagination',
          description:
            'Retrieve leads with support for filtering by status, search, pagination, and sorting. Includes tenant isolation and role-based access control.',
        },
      }
    )

    // Get lead by ID
    .get(
      '/:id',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          const leadData = await db
            .select({
              id: lead.id,
              userId: lead.userId,
              destination: lead.destination,
              origin: lead.origin,
              weight: lead.weight,
              status: lead.status,
              notes: lead.notes,
              tenantId: lead.tenantId,
              assignedTo: lead.assignedTo,
              isConverted: lead.isConverted,
              isArchived: lead.isArchived,
              isDeleted: lead.isDeleted,
              convertedAt: lead.convertedAt,
              deletedAt: lead.deletedAt,
              createdAt: lead.createdAt,
              updatedAt: lead.updatedAt,
              userName: user.name,
              userEmail: user.email,
              tenantName: tenant.name,
              tenantCode: tenant.code,
            })
            .from(lead)
            .leftJoin(user, eq(lead.userId, user.id))
            .leftJoin(tenant, eq(lead.tenantId, tenant.id))
            .where(and(...buildLeadConditions(session, id)))
            .limit(1);

          if (leadData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Lead not found', status: 404 };
          }

          return { success: true, data: leadData[0] };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error fetching lead', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['leads'],
          summary: 'Get lead by ID',
          description:
            'Retrieve a specific lead by its ID with tenant isolation and role-based access control.',
        },
      }
    )

    // Create new lead
    .post(
      '/',
      async ({ body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = createLeadSchema.parse(sanitizedBody);
        try {
          const session = await validateSession(headers);

          // Validate assignedTo user exists and assignment permissions
          if (validatedBody.assignedTo) {
            // Check if user can assign leads
            if (!canAssignLeads(session)) {
              set.status = 403;
              return {
                success: false,
                error: 'Only admins and moderators can assign leads',
                status: 403,
              };
            }

            const assignedUserData = await db
              .select({
                id: user.id,
                role: user.role,
                tenantId: user.tenantId,
              })
              .from(user)
              .where(eq(user.id, validatedBody.assignedTo))
              .limit(1);

            if (assignedUserData.length === 0) {
              set.status = 400;
              return {
                success: false,
                error: 'Assigned user not found',
                status: 400,
              };
            }

            const assignedUserInfo = assignedUserData[0];

            // Ensure assigned user is admin/moderator
            if (
              assignedUserInfo.role !== 'admin' &&
              assignedUserInfo.role !== 'moderator'
            ) {
              set.status = 400;
              return {
                success: false,
                error: 'Leads can only be assigned to admins or moderators',
                status: 400,
              };
            }

            // Ensure assigned user is in the same tenant (if applicable)
            if (
              session.user.tenantId &&
              assignedUserInfo.tenantId !== session.user.tenantId
            ) {
              set.status = 400;
              return {
                success: false,
                error: 'Cannot assign lead to user from different tenant',
                status: 400,
              };
            }
          }

          const newLead: NewLead = {
            userId: session.user.id,
            destination: validatedBody.destination,
            origin: validatedBody.origin,
            weight: validatedBody.weight || null,
            notes: validatedBody.notes || null,
            assignedTo: validatedBody.assignedTo || null,
            tenantId: session.user.tenantId || null,
            status: 'new',
            isConverted: false,
            isArchived: false,
            isDeleted: false,
          };

          const [createdLead] = await db
            .insert(lead)
            .values(newLead)
            .returning();

          set.status = 201;
          return {
            success: true,
            data: createdLead,
            message: 'Lead created successfully',
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error creating lead', { error: err });
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        body: createLeadSchema,
        detail: {
          tags: ['leads'],
          summary: 'Create new lead',
          description:
            'Create a new lead with automatic tenant assignment and user validation.',
        },
      }
    )

    // Update lead
    .put(
      '/:id',
      async ({ params: { id }, body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = updateLeadSchema.parse(sanitizedBody);

        try {
          const session = await validateSession(headers);

          // Check if user can update leads
          if (!canUpdateLeads(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can update leads',
              status: 403,
            };
          }

          // Check if lead exists and user has access
          const existingLead = await db
            .select({ id: lead.id })
            .from(lead)
            .where(and(...buildLeadConditions(session, id)))
            .limit(1);

          if (existingLead.length === 0) {
            set.status = 404;
            return { success: false, error: 'Lead not found', status: 404 };
          }

          // Validate assignedTo user exists and assignment permissions
          if (validatedBody.assignedTo) {
            // Check if user can assign leads
            if (!canAssignLeads(session)) {
              set.status = 403;
              return {
                success: false,
                error: 'Only admins and moderators can assign leads',
                status: 403,
              };
            }

            const assignedUserData = await db
              .select({
                id: user.id,
                role: user.role,
                tenantId: user.tenantId,
              })
              .from(user)
              .where(eq(user.id, validatedBody.assignedTo))
              .limit(1);

            if (assignedUserData.length === 0) {
              set.status = 400;
              return {
                success: false,
                error: 'Assigned user not found',
                status: 400,
              };
            }

            const assignedUserInfo = assignedUserData[0];

            // Ensure assigned user is admin/moderator
            if (
              assignedUserInfo.role !== 'admin' &&
              assignedUserInfo.role !== 'moderator'
            ) {
              set.status = 400;
              return {
                success: false,
                error: 'Leads can only be assigned to admins or moderators',
                status: 400,
              };
            }

            // Ensure assigned user is in the same tenant (if applicable)
            if (
              session.user.tenantId &&
              assignedUserInfo.tenantId !== session.user.tenantId
            ) {
              set.status = 400;
              return {
                success: false,
                error: 'Cannot assign lead to user from different tenant',
                status: 400,
              };
            }
          }

          const updateData = {
            ...validatedBody,
            updatedAt: new Date(),
          };

          const [updatedLead] = await db
            .update(lead)
            .set(updateData)
            .where(eq(lead.id, id))
            .returning();

          return {
            success: true,
            data: updatedLead,
            message: 'Lead updated successfully',
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error updating lead', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        body: updateLeadSchema,
        detail: {
          tags: ['leads'],
          summary: 'Update lead',
          description:
            'Update an existing lead with validation and access control.',
        },
      }
    )

    // Change lead status
    .patch(
      '/:id/status',
      async ({ params: { id }, body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = leadStatusChangeSchema.parse(sanitizedBody);

        try {
          const session = await validateSession(headers);

          // Check if user can update lead status
          if (!canUpdateLeads(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can change lead status',
              status: 403,
            };
          }

          // Perform automatic cleanup before processing
          await cleanupService.performCleanup();

          // Check if lead exists with tenant isolation
          const existingLead = await db
            .select({
              id: lead.id,
              status: lead.status,
              isConverted: lead.isConverted,
            })
            .from(lead)
            .where(and(...buildLeadConditions(session, id)))
            .limit(1);

          if (existingLead.length === 0) {
            set.status = 404;
            return { success: false, error: 'Lead not found', status: 404 };
          }

          const { status } = validatedBody;
          const currentLead = existingLead[0];

          // Prevent unnecessary updates
          if (currentLead.status === status) {
            return {
              success: true,
              data: currentLead,
              message: `Lead status is already ${status}`,
            };
          }

          const updateData: Partial<typeof lead.$inferInsert> = {
            status,
            updatedAt: new Date(),
          };

          // Handle conversion logic
          if (status === 'converted') {
            updateData.isConverted = true;
            updateData.convertedAt = new Date();
          } else if (currentLead.isConverted) {
            // If changing from converted to any other status, reset conversion
            updateData.isConverted = false;
            updateData.convertedAt = null;
          }

          // Update lead status
          const [updatedLead] = await db
            .update(lead)
            .set(updateData)
            .where(eq(lead.id, id))
            .returning();

          // Send notification for status changes to 'contacted' or 'converted'
          if (status === 'contacted' || status === 'converted') {
            try {
              const notification = {
                id: crypto.randomUUID(),
                type:
                  status === 'converted'
                    ? ('success' as const)
                    : ('info' as const),
                title: `Lead ${status === 'converted' ? 'Converted' : 'Contacted'}`,
                message: `Lead from ${updatedLead.origin} to ${updatedLead.destination} has been ${status}`,
                timestamp: Date.now(),
                userId: session.user.id,
                tenantId: session.user.tenantId || undefined,
                data: {
                  leadId: updatedLead.id,
                  status: status,
                  destination: updatedLead.destination,
                  origin: updatedLead.origin,
                },
              };

              // Send to the user who owns the lead
              if (notificationServer) {
                await notificationServer.sendToUser(
                  session.user.id,
                  notification
                );

                // If there's a tenant, also send to all users in that tenant
                if (session.user.tenantId) {
                  await notificationServer.sendToTenant(
                    session.user.tenantId,
                    notification
                  );
                }
              }
            } catch (error) {
              logger.warn('Error sending notification', error);
            }
          }

          const statusMessage =
            status === 'converted'
              ? `Lead status changed to ${status} and marked for auto-archive in 30 days`
              : `Lead status changed to ${status}`;

          return {
            success: true,
            data: updatedLead,
            message: statusMessage,
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error updating lead status', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        body: leadStatusChangeSchema,
        detail: {
          tags: ['leads'],
          summary: 'Change lead status',
          description:
            'Update the status of a lead with automatic conversion tracking and cleanup integration.',
        },
      }
    )

    // Archive/Unarchive lead
    .patch(
      '/:id/archive',
      async ({ params: { id }, body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = leadArchiveSchema.parse(sanitizedBody);

        try {
          const session = await validateSession(headers);
          const { archived } = validatedBody;

          // Check if user can archive leads
          if (!canUpdateLeads(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can archive leads',
              status: 403,
            };
          }

          // Check if lead exists first
          const existingLead = await db
            .select({
              id: lead.id,
              isArchived: lead.isArchived,
            })
            .from(lead)
            .where(and(...buildLeadConditions(session, id)))
            .limit(1);

          if (existingLead.length === 0) {
            set.status = 404;
            return { success: false, error: 'Lead not found', status: 404 };
          }

          // Prevent unnecessary updates
          if (existingLead[0].isArchived === archived) {
            return {
              success: true,
              data: existingLead[0],
              message: `Lead is already ${archived ? 'archived' : 'unarchived'}`,
            };
          }

          const [updatedLead] = await db
            .update(lead)
            .set({
              isArchived: archived,
              updatedAt: new Date(),
            })
            .where(eq(lead.id, id))
            .returning();

          return {
            success: true,
            data: updatedLead,
            message: `Lead ${archived ? 'archived' : 'unarchived'} successfully`,
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error archiving lead', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        body: leadArchiveSchema,
        detail: {
          tags: ['leads'],
          summary: 'Archive or unarchive lead',
          description:
            'Archive or unarchive a lead for better organization and workflow management.',
        },
      }
    )

    // Soft delete lead
    .delete(
      '/:id',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          // Perform automatic cleanup before processing
          await cleanupService.performCleanup();

          // Check if lead exists and user can delete it (only their own leads)
          const existingLead = await db
            .select({
              id: lead.id,
              isDeleted: lead.isDeleted,
              userId: lead.userId,
            })
            .from(lead)
            .where(and(...buildDeleteLeadConditions(session, id)))
            .limit(1);

          if (existingLead.length === 0) {
            set.status = 404;
            const errorMessage =
              session.user.role === 'user'
                ? 'Lead not found or you can only delete leads you created'
                : 'Lead not found or access denied';

            return {
              success: false,
              error: errorMessage,
              status: 404,
            };
          }

          if (existingLead[0].isDeleted) {
            return {
              success: true,
              message: 'Lead is already deleted',
            };
          }

          const [deletedLead] = await db
            .update(lead)
            .set({
              isDeleted: true,
              deletedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(lead.id, id))
            .returning();

          return {
            success: true,
            data: { id: deletedLead.id },
            message:
              'Lead deleted successfully and will be permanently removed after 30 days',
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error deleting lead', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['leads'],
          summary: 'Delete lead (soft delete)',
          description:
            'Soft delete a lead, marking it for permanent removal after 30 days.',
        },
      }
    )

    // Get lead statistics
    .get(
      '/stats/overview',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          // Perform automatic cleanup before getting stats
          await cleanupService.performCleanup();

          const conditions = buildLeadConditions(session);

          // Get comprehensive statistics
          const [statusStats, archivedStats, recentStats] = await Promise.all([
            // Status breakdown
            db
              .select({
                status: lead.status,
                count: count(),
              })
              .from(lead)
              .where(and(...conditions))
              .groupBy(lead.status),

            // Archived vs active
            db
              .select({
                isArchived: lead.isArchived,
                count: count(),
              })
              .from(lead)
              .where(and(...conditions))
              .groupBy(lead.isArchived),

            // Recent activity (last 30 days)
            db
              .select({
                count: count(),
              })
              .from(lead)
              .where(
                and(
                  ...conditions,
                  eq(
                    lead.createdAt,
                    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
                  )
                )
              ),
          ]);

          const totalLeads = statusStats.reduce(
            (sum: number, stat: any) => sum + stat.count,
            0
          );
          const convertedLeads =
            statusStats.find((s: any) => s.status === 'converted')?.count || 0;
          const conversionRate =
            totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;
          const archivedLeads =
            archivedStats.find((s: any) => s.isArchived)?.count || 0;
          const activeLeads =
            archivedStats.find((s: any) => !s.isArchived)?.count || 0;
          const recentLeads = recentStats[0]?.count || 0;

          return {
            success: true,
            data: {
              overview: {
                totalLeads,
                activeLeads,
                archivedLeads,
                convertedLeads,
                conversionRate: Math.round(conversionRate * 100) / 100,
                recentLeads,
              },
              statusBreakdown: statusStats,
              archivedBreakdown: archivedStats,
            },
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error fetching lead stats', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        detail: {
          tags: ['leads'],
          summary: 'Get comprehensive lead statistics',
          description:
            'Retrieve detailed statistics including status breakdown, conversion rates, and recent activity.',
        },
      }
    )

    // Manual cleanup endpoint (admin only) - Legacy
    .post(
      '/cleanup',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (session.user.role !== 'admin') {
            set.status = 403;
            return {
              success: false,
              error: 'Admin access required',
              status: 403,
            };
          }

          const cleanupResult = await cleanupService.performCleanup();

          return {
            success: true,
            data: cleanupResult,
            message: 'Cleanup completed successfully',
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error during manual cleanup', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        detail: {
          tags: ['leads'],
          summary: 'Manual cleanup of old leads (Admin only) - Legacy',
          description:
            'Legacy cleanup endpoint. Use /lifecycle/process for new lifecycle management.',
        },
      }
    )

    // Lead lifecycle management endpoints (Admin only)
    .post(
      '/lifecycle/process',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (session.user.role !== 'admin') {
            set.status = 403;
            return { success: false, error: 'Admin access required' };
          }

          const results = await LeadLifecycleService.processLifecycle();

          return {
            success: true,
            data: results,
            message: 'Lead lifecycle processing completed',
          };
        } catch (err) {
          logger.error('Error processing lead lifecycle', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        detail: {
          tags: ['leads'],
          summary: 'Process lead lifecycle (Admin only)',
          description:
            'Move leads through lifecycle stages: active -> completed -> archived -> deleted',
        },
      }
    )

    .get(
      '/lifecycle/stats',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (session.user.role !== 'admin') {
            set.status = 403;
            return { success: false, error: 'Admin access required' };
          }

          const stats = await LeadLifecycleService.getLifecycleStats();

          return {
            success: true,
            data: stats,
            message: 'Lead lifecycle statistics retrieved',
          };
        } catch (err) {
          logger.error('Error getting lifecycle stats', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        detail: {
          tags: ['leads'],
          summary: 'Get lead lifecycle statistics (Admin only)',
          description: 'Get breakdown of leads by lifecycle stage and status',
        },
      }
    )

    .delete(
      '/lifecycle/cleanup/:status/:days',
      async ({ params: { status, days }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (session.user.role !== 'admin') {
            set.status = 403;
            return { success: false, error: 'Admin access required' };
          }

          if (status !== 'converted' && status !== 'failed') {
            set.status = 400;
            return {
              success: false,
              error: 'Status must be "converted" or "failed"',
            };
          }

          const deletedCount = await LeadLifecycleService.forceCleanupByStatus(
            status as 'converted' | 'failed',
            parseInt(days)
          );

          return {
            success: true,
            data: { deletedCount },
            message: `Deleted ${deletedCount} ${status} leads older than ${days} days`,
          };
        } catch (err) {
          logger.error('Error in force cleanup', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({
          status: t.String(),
          days: t.String(),
        }),
        detail: {
          tags: ['leads'],
          summary: 'Force cleanup leads by status (Admin only)',
          description:
            'Immediately delete converted or failed leads older than specified days',
        },
      }
    )

    // Bulk operations endpoint
    .post(
      '/bulk',
      async ({ body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = leadBulkOperationSchema.parse(sanitizedBody);

        try {
          const session = await validateSession(headers);
          const { action, leadIds } = validatedBody;

          if (!leadIds || leadIds.length === 0) {
            set.status = 400;
            return {
              success: false,
              error: 'No lead IDs provided',
              status: 400,
            };
          }

          // Verify all leads exist and user has access
          const existingLeads = await db
            .select({ id: lead.id })
            .from(lead)
            .where(
              and(...buildLeadConditions(session), inArray(lead.id, leadIds))
            );

          if (existingLeads.length !== leadIds.length) {
            set.status = 404;
            return {
              success: false,
              error: 'Some leads not found or access denied',
              status: 404,
            };
          }

          let updateData: Partial<typeof lead.$inferInsert> = {
            updatedAt: new Date(),
          };

          let message = '';

          switch (action) {
            case 'archive':
              updateData.isArchived = true;
              message = `${leadIds.length} leads archived successfully`;
              break;
            case 'unarchive':
              updateData.isArchived = false;
              message = `${leadIds.length} leads unarchived successfully`;
              break;
            case 'delete':
              updateData.isDeleted = true;
              updateData.deletedAt = new Date();
              message = `${leadIds.length} leads deleted successfully`;
              break;
            default:
              set.status = 400;
              return { success: false, error: 'Invalid action', status: 400 };
          }

          // Perform bulk update
          const results = await db
            .update(lead)
            .set(updateData)
            .where(inArray(lead.id, leadIds))
            .returning({ id: lead.id });

          return {
            success: true,
            data: { updatedIds: results.map((r) => r.id) },
            message,
          };
        } catch (err) {
          if (err instanceof Error && err.message === 'Unauthorized') {
            set.status = 401;
            return { success: false, error: 'Unauthorized', status: 401 };
          }
          logger.error('Error in bulk operation', err);
          set.status = 500;
          return {
            success: false,
            error: 'Internal server error',
            status: 500,
          };
        }
      },
      {
        body: leadBulkOperationSchema,
        detail: {
          tags: ['leads'],
          summary: 'Bulk operations on leads',
          description:
            'Perform bulk archive, unarchive, or delete operations on multiple leads.',
        },
      }
    )

    // Get users for lead assignment (Admin/Moderator only)
    .get(
      '/users/assignable',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (!canAssignLeads(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can view assignable users',
            };
          }

          // Build conditions for users that can be assigned leads (admin/moderator only)
          const conditions = [
            eq(user.isActive, true),
            or(eq(user.role, 'admin'), eq(user.role, 'moderator')),
          ];

          // If user is tenant admin, only show users from their tenant
          if (session.user.role === 'moderator' && session.user.tenantId) {
            conditions.push(eq(user.tenantId, session.user.tenantId));
          }

          const assignableUsers = await db
            .select({
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              tenantId: user.tenantId,
            })
            .from(user)
            .where(and(...conditions))
            .orderBy(user.name);

          return {
            success: true,
            data: assignableUsers,
          };
        } catch (err) {
          logger.error('Error fetching assignable users for leads', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        detail: {
          tags: ['leads'],
          summary: 'Get users for lead assignment (Admin/Moderator only)',
          description:
            'Get list of admin/moderator users that can be assigned to leads',
        },
      }
    );
