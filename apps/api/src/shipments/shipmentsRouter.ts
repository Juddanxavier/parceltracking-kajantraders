/** @format */

import Elysia, { t } from 'elysia';
import { eq, and, desc, count, ilike } from 'drizzle-orm';
import { db } from '../db';
import {
  shipment,
  type NewShipment,
  type Carrier,
  type ShipmentStatus,
} from '../db/schema/shipments';
import { user } from '../db/schema/user';
import { tenant } from '../db/schema/tenant';
import { alias } from 'drizzle-orm/pg-core';

// Create alias for assigned user to avoid conflicts in joins
const assignedUser = alias(user, 'assigned_user');
import { betterAuthPlugins } from '../http/plugins/better-auth';
import { auth } from '../auth';
import { logger } from '../utils/logger';
import { generateSimpleSlug } from '../utils/slug';
import { env } from '../config/environment';
import { ShipmentLifecycleService } from '../services/shipment-lifecycle';
import { createRateLimit } from '../middleware/security';

// Import validation schemas
import {
  createShipmentSchema as createShipmentZodSchema,
  updateShipmentSchema as updateShipmentZodSchema,
  shipmentQuerySchema,
  InputSanitizer,
  sanitizeRequestBody,
  sanitizeQueryParams,
  z,
} from '../validation';

interface AuthenticatedUser {
  id: string;
  role: string;
  tenantId?: string;
}

interface AuthSession {
  user: AuthenticatedUser;
}

const validateSession = async (headers: Headers): Promise<AuthSession> => {
  const session = await auth.api.getSession({ headers });
  if (!session) {
    throw new Error('Authentication required');
  }
  return session as AuthSession;
};

// Helper function to build role-based access conditions
const buildShipmentConditions = (session: AuthSession, shipmentId?: string) => {
  const conditions = [eq(shipment.isActive, true)];

  // Tenant isolation - always apply if user has tenantId
  if (session.user.tenantId) {
    conditions.push(eq(shipment.tenantId, session.user.tenantId));
  }

  if (shipmentId) {
    conditions.push(eq(shipment.id, shipmentId));
  }

  // Role-based access control
  if (session.user.role === 'admin') {
    // Global admin: can see all shipments (no additional conditions)
  } else if (session.user.role === 'moderator' && session.user.tenantId) {
    // Tenant admin: can see all shipments in their tenant (tenant condition already applied above)
  } else {
    // Regular user: can only see shipments assigned to them
    conditions.push(eq(shipment.assignedTo, session.user.id));
  }

  return conditions;
};

// Helper function to check if user can create shipments
const canCreateShipments = (session: AuthSession): boolean => {
  return session.user.role === 'admin' || session.user.role === 'moderator';
};

// Helper function to check if user can manage shipments (assign, update, etc.)
const canManageShipments = (session: AuthSession): boolean => {
  return session.user.role === 'admin' || session.user.role === 'moderator';
};

const generateWhitelabelCode = (): string => {
  const prefix = 'WL';
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = prefix + '-';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const addressSchema = t.Object({
  street: t.String({ minLength: 1 }),
  city: t.String({ minLength: 1 }),
  state: t.String({ minLength: 1 }),
  zip: t.String({ minLength: 1 }),
  country: t.String({ minLength: 1 }),
});

const createShipmentSchema = t.Object({
  trackingNumber: t.String({ minLength: 1 }),
  carrier: t.Union([
    t.Literal('fedex'),
    t.Literal('ups'),
    t.Literal('dhl'),
    t.Literal('usps'),
    t.Literal('shippo'),
  ]),
  assignedTo: t.Optional(
    t.String({
      description: 'User ID to assign this shipment to',
    })
  ),
});

const updateShipmentSchema = t.Object({
  trackingNumber: t.Optional(t.String({ minLength: 1 })),
  carrier: t.Optional(
    t.Union([
      t.Literal('fedex'),
      t.Literal('ups'),
      t.Literal('dhl'),
      t.Literal('usps'),
      t.Literal('shippo'),
    ])
  ),
  assignedTo: t.Optional(
    t.String({
      description: 'User ID to assign this shipment to',
    })
  ),
});

const querySchema = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1, default: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100, default: 20 })),
  status: t.Optional(
    t.Union([
      t.Literal('pending'),
      t.Literal('in_transit'),
      t.Literal('delivered'),
      t.Literal('exception'),
      t.Literal('cancelled'),
    ])
  ),
  carrier: t.Optional(
    t.Union([
      t.Literal('fedex'),
      t.Literal('ups'),
      t.Literal('dhl'),
      t.Literal('usps'),
      t.Literal('shippo'),
    ])
  ),
  search: t.Optional(t.String({ minLength: 1 })),
});

export const createShipmentsRouter = (notificationServer?: any) =>
  new Elysia({ prefix: '/shipments' })
    .use(betterAuthPlugins)

    // Get all shipments
    .get(
      '/',
      async ({ query, request: { headers }, set }) => {
        // Validate and sanitize query parameters
        const sanitizedQuery = sanitizeQueryParams(query as any);
        const validatedQuery = shipmentQuerySchema.parse({
          page: query.page ? parseInt(String(query.page)) : 1,
          limit: query.limit ? parseInt(String(query.limit)) : 20,
          status: query.status,
          carrier: query.carrier,
          search: query.search
            ? InputSanitizer.sanitizeSearchQuery(String(query.search))
            : undefined,
          sortBy: query.sortBy || 'createdAt',
          sortOrder: query.sortOrder || 'desc',
        });

        try {
          const session = await validateSession(headers);
          const { page, limit, status, carrier, search } = validatedQuery;
          const offset = (page - 1) * limit;

          const conditions = buildShipmentConditions(session);

          if (status) {
            conditions.push(eq(shipment.status, status));
          }

          if (carrier) {
            conditions.push(eq(shipment.carrier, carrier));
          }

          if (search) {
            conditions.push(ilike(shipment.trackingNumber, `%${search}%`));
          }

          const [shipments, totalCount] = await Promise.all([
            db
              .select({
                id: shipment.id,
                trackingNumber: shipment.trackingNumber,
                whitelabelCode: shipment.whitelabelCode,
                slug: shipment.slug,
                carrier: shipment.carrier,
                assignedTo: shipment.assignedTo,
                originAddress: shipment.originAddress,
                destinationAddress: shipment.destinationAddress,
                status: shipment.status,
                currentLocation: shipment.currentLocation,
                estimatedDelivery: shipment.estimatedDelivery,
                actualDelivery: shipment.actualDelivery,
                createdAt: shipment.createdAt,
                updatedAt: shipment.updatedAt,
                createdByUser: user.name,
                assignedUserName: assignedUser.name,
                tenantName: tenant.name,
              })
              .from(shipment)
              .leftJoin(user, eq(shipment.userId, user.id))
              .leftJoin(assignedUser, eq(shipment.assignedTo, assignedUser.id))
              .leftJoin(tenant, eq(shipment.tenantId, tenant.id))
              .where(and(...conditions))
              .orderBy(desc(shipment.createdAt))
              .limit(limit)
              .offset(offset),

            db
              .select({ count: count() })
              .from(shipment)
              .where(and(...conditions))
              .then((result) => result[0].count),
          ]);

          return {
            success: true,
            data: shipments,
            pagination: {
              page,
              limit,
              total: totalCount,
              totalPages: Math.ceil(totalCount / limit),
            },
          };
        } catch (err) {
          logger.error('Error fetching shipments', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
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
              t.Literal('pending'),
              t.Literal('in_transit'),
              t.Literal('delivered'),
              t.Literal('exception'),
              t.Literal('cancelled'),
            ])
          ),
          carrier: t.Optional(
            t.Union([
              t.Literal('fedex'),
              t.Literal('ups'),
              t.Literal('dhl'),
              t.Literal('usps'),
              t.Literal('shippo'),
            ])
          ),
          search: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
          sortBy: t.Optional(
            t.Union([
              t.Literal('createdAt'),
              t.Literal('updatedAt'),
              t.Literal('trackingNumber'),
              t.Literal('status'),
              t.Literal('carrier'),
            ])
          ),
          sortOrder: t.Optional(t.Union([t.Literal('asc'), t.Literal('desc')])),
        }),
        detail: {
          tags: ['shipments'],
          summary: 'Get all shipments with filtering and pagination',
          description:
            'Retrieve shipments with support for filtering by status, carrier, search, and pagination. Includes tenant isolation and role-based access control.',
        },
      }
    )

    // Get shipment by ID
    .get(
      '/:id',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          const shipmentData = await db
            .select({
              // Shipment fields
              id: shipment.id,
              trackingNumber: shipment.trackingNumber,
              whitelabelCode: shipment.whitelabelCode,
              slug: shipment.slug,
              carrier: shipment.carrier,
              status: shipment.status,
              originAddress: shipment.originAddress,
              destinationAddress: shipment.destinationAddress,
              currentLocation: shipment.currentLocation,
              estimatedDelivery: shipment.estimatedDelivery,
              actualDelivery: shipment.actualDelivery,
              trackingEvents: shipment.trackingEvents,
              lastTracked: shipment.lastTracked,
              createdAt: shipment.createdAt,
              updatedAt: shipment.updatedAt,
              assignedTo: shipment.assignedTo,
              userId: shipment.userId,
              tenantId: shipment.tenantId,
              // Joined fields
              assignedUserName: user.name,
              tenantName: tenant.name,
            })
            .from(shipment)
            .leftJoin(user, eq(shipment.userId, user.id))
            .leftJoin(tenant, eq(shipment.tenantId, tenant.id))
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          return { success: true, data: shipmentData[0] };
        } catch (err) {
          logger.error('Error fetching shipment', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Get shipment by ID',
          description:
            'Retrieve a specific shipment by its ID with tenant isolation and role-based access control.',
        },
      }
    )

    // Create new shipment
    .post(
      '/',
      async ({ body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = createShipmentZodSchema.parse(sanitizedBody);

        try {
          const session = await validateSession(headers);

          // Check if user can create shipments
          if (!canCreateShipments(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can create shipments',
            };
          }

          // Validate Track123 is configured
          if (!env.TRACK123_API_KEY) {
            set.status = 400;
            return {
              success: false,
              error: 'Track123 API key not configured',
            };
          }

          // Validate assignedTo user exists if provided
          if (validatedBody.assignedTo) {
            const assignedUser = await db
              .select({ id: user.id, tenantId: user.tenantId })
              .from(user)
              .where(eq(user.id, validatedBody.assignedTo))
              .limit(1);

            if (assignedUser.length === 0) {
              set.status = 400;
              return {
                success: false,
                error: 'Assigned user not found',
              };
            }

            // Ensure assigned user is in the same tenant (if applicable)
            if (
              session.user.tenantId &&
              assignedUser[0].tenantId !== session.user.tenantId
            ) {
              set.status = 400;
              return {
                success: false,
                error: 'Cannot assign shipment to user from different tenant',
              };
            }
          }

          // Validate tracking number format (basic check)
          if (validatedBody.trackingNumber.length < 8) {
            logger.warn(
              `Tracking number too short: ${validatedBody.trackingNumber}`
            );
          }

          const whitelabelCode = generateWhitelabelCode();
          const slug = generateSimpleSlug(whitelabelCode);

          // Fetch tracking data using Track123
          const { TrackingService } = await import('../services/tracking');

          logger.info(
            `Validating tracking number ${validatedBody.trackingNumber} using Track123`
          );

          const trackingData = await TrackingService.trackShipment(
            validatedBody.trackingNumber
          );

          // Check if tracking service is available
          if (!trackingData.success) {
            set.status = 400;
            return {
              success: false,
              error:
                trackingData.error ||
                'Unable to connect to tracking service. Please try again.',
            };
          }

          // Allow creation even if no data yet - Track123 needs time to fetch from carrier
          logger.info(
            `Tracking number accepted: carrier=${trackingData.carrier || 'pending'}, status=${trackingData.status}, events=${trackingData.events?.length || 0}`
          );

          // Create shipment with tracking data
          const newShipment: NewShipment = {
            userId: session.user.id,
            tenantId: session.user.tenantId || null,
            trackingNumber: validatedBody.trackingNumber,
            whitelabelCode,
            slug,
            carrier: trackingData.carrier || validatedBody.carrier || null, // Use detected carrier
            trackingProvider: 'track123', // Using Track123
            assignedTo: validatedBody.assignedTo || null,
            customerName: validatedBody.customerName || null,
            customerEmail: validatedBody.customerEmail || null,
            customerPhone: validatedBody.customerPhone || null,
            customerWhatsApp: validatedBody.customerWhatsApp || null,
            notificationPreferences:
              validatedBody.notificationPreferences || null,
            originAddress: null,
            destinationAddress: null,
            status: (trackingData.status as any) || 'pending',
            currentLocation: trackingData.currentLocation || null,
            estimatedDelivery: trackingData.estimatedDelivery || null,
            trackingEvents: trackingData.events || [],
            lastTracked: new Date(),
            metadata: null,
            accessCount: 0,
            isActive: true,
          };

          let createdShipment;
          try {
            [createdShipment] = await db
              .insert(shipment)
              .values(newShipment)
              .returning();
          } catch (dbError: any) {
            // Drizzle ORM wraps database errors, so check both the error and its cause
            const actualError = dbError.cause || dbError;

            // Handle duplicate tracking number error
            if (actualError.code === '23505') {
              if (
                actualError.constraint === 'shipments_tracking_number_unique'
              ) {
                logger.warn('Duplicate tracking number attempt', {
                  trackingNumber: validatedBody.trackingNumber,
                  detail: actualError.detail,
                });
                set.status = 409;
                return {
                  success: false,
                  error: `Tracking number ${validatedBody.trackingNumber} already exists in the system`,
                };
              }
              // Handle other unique constraint violations
              logger.error('Unique constraint violation', {
                constraint: actualError.constraint,
                detail: actualError.detail,
              });
              set.status = 409;
              return {
                success: false,
                error: 'A shipment with this information already exists',
              };
            }

            // Handle foreign key violations
            if (actualError.code === '23503') {
              logger.error('Foreign key violation', {
                constraint: actualError.constraint,
                detail: actualError.detail,
              });
              set.status = 400;
              return {
                success: false,
                error:
                  'Invalid reference: The specified user or tenant does not exist',
              };
            }

            // Log unexpected database errors
            logger.error('Database error creating shipment', {
              code: actualError.code,
              message: actualError.message,
              constraint: actualError.constraint,
            });

            set.status = 500;
            return {
              success: false,
              error: 'Failed to create shipment due to a database error',
            };
          }

          // Send in-app notification for shipment creation
          try {
            const { ShipmentNotificationService } = await import(
              '../services/shipment-notifications'
            );

            const customer = validatedBody.customerName
              ? {
                  name: validatedBody.customerName,
                  email: validatedBody.customerEmail || '',
                }
              : undefined;

            await ShipmentNotificationService.notifyShipmentCreated(
              createdShipment,
              customer
            );
          } catch (notificationError) {
            logger.error('Failed to send shipment creation notification', {
              trackingNumber: createdShipment.trackingNumber,
              error:
                notificationError instanceof Error
                  ? notificationError.message
                  : 'Unknown error',
            });
            // Don't fail the request if notification fails
          }

          set.status = 201;
          return {
            success: true,
            data: createdShipment,
            message:
              'Shipment created successfully with validated tracking data',
          };
        } catch (err) {
          logger.error('Error creating shipment', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        body: createShipmentZodSchema,
        detail: {
          tags: ['shipments'],
          summary: 'Create new shipment',
          description:
            'Create a new shipment with automatic white label code generation and tenant assignment. Requires valid tracking data from carrier API - shipment will not be created if tracking number is invalid.',
        },
      }
    )

    // Update shipment
    .put(
      '/:id',
      async ({ params: { id }, body, request: { headers }, set }) => {
        // Validate and sanitize input
        const sanitizedBody = sanitizeRequestBody(body as any);
        const validatedBody = updateShipmentZodSchema.parse(sanitizedBody);

        try {
          const session = await validateSession(headers);

          // Check if user can manage shipments
          if (!canManageShipments(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can update shipments',
            };
          }

          const existingShipment = await db
            .select({ id: shipment.id })
            .from(shipment)
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (existingShipment.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          // Validate assignedTo user exists if provided
          if (validatedBody.assignedTo) {
            const assignedUser = await db
              .select({ id: user.id, tenantId: user.tenantId })
              .from(user)
              .where(eq(user.id, validatedBody.assignedTo))
              .limit(1);

            if (assignedUser.length === 0) {
              set.status = 400;
              return {
                success: false,
                error: 'Assigned user not found',
              };
            }

            // Ensure assigned user is in the same tenant (if applicable)
            if (
              session.user.tenantId &&
              assignedUser[0].tenantId !== session.user.tenantId
            ) {
              set.status = 400;
              return {
                success: false,
                error: 'Cannot assign shipment to user from different tenant',
              };
            }
          }

          const updateData = {
            ...validatedBody,
            updatedAt: new Date(),
          };

          let updatedShipment;
          try {
            [updatedShipment] = await db
              .update(shipment)
              .set(updateData)
              .where(eq(shipment.id, id))
              .returning();
          } catch (dbError: any) {
            // Drizzle ORM wraps database errors, so check both the error and its cause
            const actualError = dbError.cause || dbError;

            // Handle duplicate tracking number error
            if (actualError.code === '23505') {
              if (
                actualError.constraint === 'shipments_tracking_number_unique'
              ) {
                logger.warn('Duplicate tracking number attempt during update', {
                  trackingNumber: validatedBody.trackingNumber,
                  detail: actualError.detail,
                });
                set.status = 409;
                return {
                  success: false,
                  error: `Tracking number ${validatedBody.trackingNumber} already exists in the system`,
                };
              }
              // Handle other unique constraint violations
              logger.error('Unique constraint violation during update', {
                constraint: actualError.constraint,
                detail: actualError.detail,
              });
              set.status = 409;
              return {
                success: false,
                error: 'A shipment with this information already exists',
              };
            }

            // Handle foreign key violations
            if (actualError.code === '23503') {
              logger.error('Foreign key violation during update', {
                constraint: actualError.constraint,
                detail: actualError.detail,
              });
              set.status = 400;
              return {
                success: false,
                error:
                  'Invalid reference: The specified user or tenant does not exist',
              };
            }

            // Log unexpected database errors
            logger.error('Database error updating shipment', {
              code: actualError.code,
              message: actualError.message,
              constraint: actualError.constraint,
            });

            set.status = 500;
            return {
              success: false,
              error: 'Failed to update shipment due to a database error',
            };
          }

          return {
            success: true,
            data: updatedShipment,
            message: 'Shipment updated successfully',
          };
        } catch (err) {
          logger.error('Error updating shipment', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        body: updateShipmentZodSchema,
        detail: {
          tags: ['shipments'],
          summary: 'Update shipment',
          description:
            'Update an existing shipment with validation and access control.',
        },
      }
    )

    // Delete shipment (soft delete)
    .delete(
      '/:id',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          // Check if user can manage shipments
          if (!canManageShipments(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can delete shipments',
            };
          }

          // Check if shipment exists and user can delete it
          const existingShipment = await db
            .select({
              id: shipment.id,
              isActive: shipment.isActive,
              userId: shipment.userId,
              trackingNumber: shipment.trackingNumber,
            })
            .from(shipment)
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (existingShipment.length === 0) {
            set.status = 404;
            return {
              success: false,
              error: 'Shipment not found or access denied',
            };
          }

          if (!existingShipment[0].isActive) {
            return {
              success: true,
              message: 'Shipment is already deleted',
            };
          }

          // Delete from tracking provider
          const { TrackingService } = await import('../services/tracking');
          await TrackingService.deleteTracking(
            existingShipment[0].trackingNumber
          );

          // Soft delete the shipment from database
          const [deletedShipment] = await db
            .update(shipment)
            .set({
              isActive: false,
              lifecycle: 'deleted',
              updatedAt: new Date(),
            })
            .where(eq(shipment.id, id))
            .returning();

          return {
            success: true,
            data: { id: deletedShipment.id },
            message: 'Shipment deleted successfully',
          };
        } catch (err) {
          logger.error('Error deleting shipment', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Delete shipment (soft delete)',
          description:
            'Soft delete a shipment by marking it as inactive and setting lifecycle to deleted.',
        },
      }
    )

    // Track by slug (simple endpoint)
    .get(
      '/track/slug/:slug',
      async ({ params: { slug }, set }) => {
        try {
          const shipmentData = await db
            .select()
            .from(shipment)
            .where(eq(shipment.slug, slug))
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          return { success: true, data: shipmentData[0] };
        } catch (err) {
          logger.error('Error tracking shipment by slug', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ slug: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Track shipment by slug',
          description: 'Track shipment using slug',
        },
      }
    )

    // Track by white label code (public endpoint)
    .use(createRateLimit('public'))
    .get(
      '/track/:code',
      async ({ params: { code }, set }) => {
        try {
          // Use lifecycle-aware retrieval
          const shipmentData =
            await ShipmentLifecycleService.getShipmentByWhitelabel(code);

          if (!shipmentData) {
            set.status = 404;
            return { success: false, error: 'Tracking code not found' };
          }

          // Increment access count (only for active/completed shipments)
          if (shipmentData.lifecycle !== 'archived') {
            await db
              .update(shipment)
              .set({
                accessCount: shipmentData.accessCount + 1,
                updatedAt: new Date(),
              })
              .where(eq(shipment.whitelabelCode, code));
          }

          return { success: true, data: shipmentData };
        } catch (err) {
          logger.error('Error tracking shipment', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ code: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Track shipment by white label code',
          description:
            'Public endpoint to track shipment using white label code. No authentication required.',
        },
      }
    )

    // Admin tracking by white label code (authenticated endpoint with full data)
    .get(
      '/admin/track/:code',
      async ({ params: { code }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          const shipmentData = await db
            .select({
              // Shipment fields
              id: shipment.id,
              trackingNumber: shipment.trackingNumber,
              whitelabelCode: shipment.whitelabelCode,
              slug: shipment.slug,
              carrier: shipment.carrier,
              status: shipment.status,
              originAddress: shipment.originAddress,
              destinationAddress: shipment.destinationAddress,
              currentLocation: shipment.currentLocation,
              estimatedDelivery: shipment.estimatedDelivery,
              actualDelivery: shipment.actualDelivery,
              trackingEvents: shipment.trackingEvents,
              lastTracked: shipment.lastTracked,
              createdAt: shipment.createdAt,
              updatedAt: shipment.updatedAt,
              assignedTo: shipment.assignedTo,
              userId: shipment.userId,
              tenantId: shipment.tenantId,
              lifecycle: shipment.lifecycle,
              // Joined fields
              assignedUserName: user.name,
              tenantName: tenant.name,
            })
            .from(shipment)
            .leftJoin(user, eq(shipment.userId, user.id))
            .leftJoin(tenant, eq(shipment.tenantId, tenant.id))
            .where(
              and(
                eq(shipment.whitelabelCode, code),
                eq(shipment.isActive, true),
                // Apply tenant isolation if user has tenantId
                session.user.tenantId
                  ? eq(shipment.tenantId, session.user.tenantId)
                  : undefined
              )
            )
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          return { success: true, data: shipmentData[0] };
        } catch (err) {
          logger.error('Error fetching admin shipment tracking', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ code: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Admin track shipment by white label code',
          description:
            'Admin endpoint to track shipment using white label code with full data including addresses and user information.',
        },
      }
    )

    // Webhook endpoint for tracking provider updates
    .use(createRateLimit('webhook'))
    .post(
      '/webhook/:provider',
      async ({ params: { provider }, body, set }) => {
        try {
          logger.info(`Received webhook from ${provider}`, body);

          // Find shipment by tracking number from webhook payload
          const trackingNumber =
            (body as any).tracking_number || (body as any).trackingNumber;

          if (!trackingNumber) {
            set.status = 400;
            return { success: false, error: 'No tracking number in webhook' };
          }

          // Validate provider
          if (provider !== 'track123' && provider !== 'shippo') {
            set.status = 400;
            return { success: false, error: 'Invalid tracking provider' };
          }

          const shipmentData = await db
            .select()
            .from(shipment)
            .where(
              and(
                eq(shipment.trackingNumber, trackingNumber),
                eq(shipment.trackingProvider, provider)
              )
            )
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          const currentShipment = shipmentData[0];

          // Extract status and event data from webhook (provider-specific logic needed)
          const newEvent = {
            timestamp: new Date().toISOString(),
            status: (body as any).status || 'unknown',
            description: (body as any).description || 'Status update',
            location: (body as any).location,
            carrier: currentShipment.carrier || 'unknown',
          };

          const updatedEvents = [
            ...(currentShipment.trackingEvents || []),
            newEvent,
          ];

          const previousStatus = currentShipment.status;

          // Update shipment with new event and webhook data
          await db
            .update(shipment)
            .set({
              status: newEvent.status as ShipmentStatus,
              currentLocation: newEvent.location,
              trackingEvents: updatedEvents,
              webhookData: body as any,
              lastTracked: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(shipment.id, currentShipment.id));

          // Send notifications for status changes
          if (previousStatus !== newEvent.status) {
            try {
              const { ShipmentNotificationService } = await import(
                '../services/shipment-notifications'
              );

              const customer = {
                email: currentShipment.customerEmail || '',
                phone: currentShipment.customerPhone || undefined,
                whatsapp: currentShipment.customerWhatsApp || undefined,
                name: currentShipment.customerName || 'Customer',
              };

              // Send appropriate notification based on status
              if (newEvent.status === 'delivered') {
                await ShipmentNotificationService.notifyDelivery(
                  currentShipment,
                  customer,
                  newEvent.location || 'Delivery address',
                  ShipmentNotificationService.getDomainForTenant(
                    currentShipment.tenantId || undefined
                  )
                );
              } else {
                // For all other status changes, send status change notification
                // This includes in-app notifications for assigned users
                await ShipmentNotificationService.notifyStatusChange(
                  currentShipment,
                  customer,
                  ShipmentNotificationService.getDomainForTenant(
                    currentShipment.tenantId || undefined
                  )
                );
              }

              // Update notification tracking in shipment
              await db
                .update(shipment)
                .set({
                  lastNotificationSent: new Date(),
                  notificationCount: currentShipment.notificationCount + 1,
                })
                .where(eq(shipment.id, currentShipment.id));

              logger.info('Notification sent for webhook update', {
                trackingNumber,
                previousStatus,
                newStatus: newEvent.status,
              });
            } catch (notificationError) {
              logger.error('Failed to send notification for webhook update', {
                trackingNumber,
                status: newEvent.status,
                error:
                  notificationError instanceof Error
                    ? notificationError.message
                    : 'Unknown error',
              });
            }
          }

          return { success: true, message: 'Webhook processed' };
        } catch (err) {
          logger.error('Error processing webhook', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ provider: t.String() }),
        body: t.Any(),
        detail: {
          tags: ['shipments'],
          summary: 'Webhook endpoint for tracking provider updates',
          description:
            'Receive real-time status updates from tracking providers (track123 or shippo). Processes webhook data and updates shipment status.',
        },
      }
    )

    // Retrack - Fetch fresh tracking data and update shipment
    .post(
      '/:id/retrack',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          const shipmentData = await db
            .select()
            .from(shipment)
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          const currentShipment = shipmentData[0];

          // Fetch fresh tracking data
          const { TrackingService } = await import('../services/tracking');
          const trackingData = await TrackingService.trackShipment(
            currentShipment.trackingNumber
          );

          if (!trackingData.success) {
            return {
              success: false,
              error: trackingData.error || 'Unable to fetch tracking data',
            };
          }

          const previousStatus = currentShipment.status;
          const newStatus = trackingData.status as ShipmentStatus;

          // Update shipment with fresh data
          const [updated] = await db
            .update(shipment)
            .set({
              carrier: trackingData.carrier || currentShipment.carrier,
              status: newStatus,
              currentLocation: trackingData.currentLocation,
              estimatedDelivery: trackingData.estimatedDelivery,
              trackingEvents: trackingData.events,
              lastTracked: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(shipment.id, id))
            .returning();

          // Send notifications if status changed
          if (previousStatus !== newStatus) {
            try {
              const { ShipmentNotificationService } = await import(
                '../services/shipment-notifications'
              );

              const customer = {
                email: currentShipment.customerEmail || '',
                phone: currentShipment.customerPhone || undefined,
                whatsapp: currentShipment.customerWhatsApp || undefined,
                name: currentShipment.customerName || 'Customer',
              };

              // Send appropriate notification based on status
              if (newStatus === 'delivered') {
                await ShipmentNotificationService.notifyDelivery(
                  currentShipment,
                  customer,
                  trackingData.currentLocation || 'Delivery address',
                  ShipmentNotificationService.getDomainForTenant(
                    currentShipment.tenantId || undefined
                  )
                );
              } else {
                // For all other status changes, send status change notification
                // This includes in-app notifications for assigned users
                await ShipmentNotificationService.notifyStatusChange(
                  currentShipment,
                  customer,
                  ShipmentNotificationService.getDomainForTenant(
                    currentShipment.tenantId || undefined
                  )
                );
              }

              // Update notification tracking
              await db
                .update(shipment)
                .set({
                  lastNotificationSent: new Date(),
                  notificationCount: currentShipment.notificationCount + 1,
                })
                .where(eq(shipment.id, id));

              logger.info('Notification sent for manual tracking update', {
                trackingNumber: currentShipment.trackingNumber,
                previousStatus,
                newStatus,
              });
            } catch (notificationError) {
              logger.error(
                'Failed to send notification for manual tracking update',
                {
                  trackingNumber: currentShipment.trackingNumber,
                  error:
                    notificationError instanceof Error
                      ? notificationError.message
                      : 'Unknown error',
                }
              );
            }
          }

          return {
            success: true,
            data: {
              shipment: updated,
              tracking: trackingData,
              statusChanged: previousStatus !== newStatus,
            },
            message: 'Tracking data refreshed successfully',
          };
        } catch (err) {
          logger.error('Error retracking shipment', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Retrack shipment',
          description:
            'Fetch fresh tracking data from the provider and update the shipment.',
        },
      }
    )

    // Get provider status and configuration
    .get(
      '/providers',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          return {
            success: true,
            data: {
              track123: {
                isActive: !!env.TRACK123_API_KEY,
                endpoint: env.TRACK123_API_ENDPOINT,
              },
            },
          };
        } catch (err) {
          logger.error('Error fetching provider status', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        detail: {
          tags: ['shipments'],
          summary: 'Get provider status and configuration',
          description:
            'Retrieve status and configuration of all shipping providers.',
        },
      }
    )

    // Get tracking URL for a shipment
    .get(
      '/:id/tracking-url',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          const shipmentData = await db
            .select({
              trackingNumber: shipment.trackingNumber,
              carrier: shipment.carrier,
            })
            .from(shipment)
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          const { trackingNumber } = shipmentData[0];
          const trackingUrl = `https://www.track123.com/track/${trackingNumber}`;

          return {
            success: true,
            data: {
              trackingUrl,
              trackingNumber,
            },
          };
        } catch (err) {
          logger.error('Error generating tracking URL', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Get carrier tracking URL',
          description: 'Get the direct carrier tracking URL for a shipment.',
        },
      }
    )

    // Lifecycle management endpoints (Admin only)
    .post(
      '/lifecycle/process',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (session.user.role !== 'admin') {
            set.status = 403;
            return { success: false, error: 'Admin access required' };
          }

          const results = await ShipmentLifecycleService.processLifecycle();

          return {
            success: true,
            data: results,
            message: 'Lifecycle processing completed',
          };
        } catch (err) {
          logger.error('Error processing lifecycle', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        detail: {
          tags: ['shipments'],
          summary: 'Process shipment lifecycle (Admin only)',
          description:
            'Move delivered shipments through lifecycle stages: active -> completed -> archived -> deleted',
        },
      }
    )

    .delete(
      '/lifecycle/cleanup/:days',
      async ({ params: { days }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (session.user.role !== 'admin') {
            set.status = 403;
            return { success: false, error: 'Admin access required' };
          }

          const deletedCount =
            await ShipmentLifecycleService.forceCleanupDelivered(
              parseInt(days)
            );

          return {
            success: true,
            data: { deletedCount },
            message: `Deleted ${deletedCount} delivered shipments older than ${days} days`,
          };
        } catch (err) {
          logger.error('Error in force cleanup', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ days: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Force cleanup delivered shipments (Admin only)',
          description:
            'Immediately delete delivered shipments older than specified days',
        },
      }
    )

    // Get notification history for a shipment
    .get(
      '/:id/notifications',
      async ({ params: { id }, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          // Check if shipment exists and user has access
          const shipmentData = await db
            .select({ id: shipment.id })
            .from(shipment)
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          const { ShipmentNotificationService } = await import(
            '../services/shipment-notifications'
          );
          const history =
            await ShipmentNotificationService.getNotificationHistory(id);

          return {
            success: true,
            data: history,
          };
        } catch (err) {
          logger.error('Error fetching notification history', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Get notification history for shipment',
          description:
            'Get the history of all notifications sent for a specific shipment',
        },
      }
    )

    // Retry failed notification
    .post(
      '/:id/notifications/retry',
      async ({ params: { id }, body, request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (!canManageShipments(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can retry notifications',
            };
          }

          const shipmentData = await db
            .select()
            .from(shipment)
            .where(and(...buildShipmentConditions(session, id)))
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          const currentShipment = shipmentData[0];

          if (!currentShipment.customerEmail) {
            set.status = 400;
            return {
              success: false,
              error: 'No customer email configured for this shipment',
            };
          }

          const { channel } = body as { channel: 'email' | 'sms' | 'whatsapp' };

          const { ShipmentNotificationService } = await import(
            '../services/shipment-notifications'
          );

          const customer = {
            email: currentShipment.customerEmail,
            phone: currentShipment.customerPhone || undefined,
            whatsapp: currentShipment.customerWhatsApp || undefined,
            name: currentShipment.customerName || 'Customer',
          };

          const result =
            await ShipmentNotificationService.retryFailedNotification(
              currentShipment,
              customer,
              channel,
              ShipmentNotificationService.getDomainForTenant(
                currentShipment.tenantId || undefined
              )
            );

          return {
            success: true,
            data: result,
            message: 'Notification retry completed',
          };
        } catch (err) {
          logger.error('Error retrying notification', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        body: t.Object({
          channel: t.Union([
            t.Literal('email'),
            t.Literal('sms'),
            t.Literal('whatsapp'),
          ]),
        }),
        detail: {
          tags: ['shipments'],
          summary: 'Retry failed notification',
          description:
            'Retry sending a failed notification for a specific channel',
        },
      }
    )

    // Get users for assignment (Admin/Moderator only)
    .get(
      '/users/assignable',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          if (!canManageShipments(session)) {
            set.status = 403;
            return {
              success: false,
              error: 'Only admins and moderators can view assignable users',
            };
          }

          // Build conditions for users that can be assigned
          const conditions = [eq(user.isActive, true)];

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
          logger.error('Error fetching assignable users', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        detail: {
          tags: ['shipments'],
          summary: 'Get users for shipment assignment (Admin/Moderator only)',
          description: 'Get list of users that can be assigned to shipments',
        },
      }
    );
