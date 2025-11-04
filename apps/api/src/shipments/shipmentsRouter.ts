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
import { ProvidersService } from '../services/providers';
import { ShipmentLifecycleService } from '../services/shipment-lifecycle';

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
        try {
          const session = await validateSession(headers);
          const { page = 1, limit = 20, status, carrier, search } = query;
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
        query: querySchema,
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

          // Validate provider is active
          const validation = ProvidersService.validateProvider(body.carrier);
          if (!validation.isValid) {
            set.status = 400;
            return {
              success: false,
              error: validation.message,
            };
          }

          // Validate assignedTo user exists if provided
          if (body.assignedTo) {
            const assignedUser = await db
              .select({ id: user.id, tenantId: user.tenantId })
              .from(user)
              .where(eq(user.id, body.assignedTo))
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

          // For Shippo, we need a real tracking number from a carrier
          if (body.carrier === 'shippo' && body.trackingNumber.length < 10) {
            logger.warn(
              `Tracking number too short for Shippo: ${body.trackingNumber}`
            );
          }

          const whitelabelCode = generateWhitelabelCode();
          const slug = generateSimpleSlug(whitelabelCode);

          // Fetch tracking data from carrier API - REQUIRED for shipment creation
          const { TrackingService } = await import('../services/tracking');
          logger.info(
            `Validating tracking number with ${body.carrier} - ${body.trackingNumber}`
          );

          const trackingData = await TrackingService.trackShipment(
            body.carrier,
            body.trackingNumber
          );

          // Require valid tracking data from carrier API
          if (!trackingData) {
            set.status = 400;
            return {
              success: false,
              error: `Invalid tracking number: Unable to fetch tracking data from ${body.carrier}. Please verify the tracking number is correct and exists in the carrier's system.`,
            };
          }

          logger.info(
            `✅ Tracking data validated: status=${trackingData.status}, events=${trackingData.events?.length || 0}, hasAddresses=${!!(trackingData.originAddress && trackingData.destinationAddress)}`
          );

          // Only create shipment if we have valid tracking data
          const newShipment: NewShipment = {
            userId: session.user.id,
            tenantId: session.user.tenantId || null,
            trackingNumber: body.trackingNumber,
            whitelabelCode,
            slug,
            carrier: body.carrier,
            assignedTo: body.assignedTo || null,
            originAddress: trackingData.originAddress || null,
            destinationAddress: trackingData.destinationAddress || null,
            status: (trackingData.status as any) || 'pending',
            currentLocation: trackingData.currentLocation || null,
            estimatedDelivery: trackingData.estimatedDelivery || null,
            trackingEvents: trackingData.events || [],
            lastTracked: new Date(),
            metadata: null,
            accessCount: 0,
            isActive: true,
          };

          const [createdShipment] = await db
            .insert(shipment)
            .values(newShipment)
            .returning();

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
        body: createShipmentSchema,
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
          if (body.assignedTo) {
            const assignedUser = await db
              .select({ id: user.id, tenantId: user.tenantId })
              .from(user)
              .where(eq(user.id, body.assignedTo))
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
            ...body,
            updatedAt: new Date(),
          };

          const [updatedShipment] = await db
            .update(shipment)
            .set(updateData)
            .where(eq(shipment.id, id))
            .returning();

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
        body: updateShipmentSchema,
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

          // Soft delete the shipment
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

    // Webhook endpoint for carrier updates
    .post(
      '/webhook/:carrier',
      async ({ params: { carrier }, body, set }) => {
        try {
          logger.info(`Received webhook from ${carrier}`, body);

          // Find shipment by tracking number from webhook payload
          // This will vary by carrier - simplified example
          const trackingNumber =
            (body as any).tracking_number || (body as any).trackingNumber;

          if (!trackingNumber) {
            set.status = 400;
            return { success: false, error: 'No tracking number in webhook' };
          }

          const shipmentData = await db
            .select()
            .from(shipment)
            .where(
              and(
                eq(shipment.trackingNumber, trackingNumber),
                eq(shipment.carrier, carrier as Carrier)
              )
            )
            .limit(1);

          if (shipmentData.length === 0) {
            set.status = 404;
            return { success: false, error: 'Shipment not found' };
          }

          const currentShipment = shipmentData[0];

          // Extract status and event data from webhook (carrier-specific logic needed)
          const newEvent = {
            timestamp: new Date().toISOString(),
            status: (body as any).status || 'unknown',
            description: (body as any).description || 'Status update',
            location: (body as any).location,
            carrier: carrier,
          };

          const updatedEvents = [
            ...(currentShipment.trackingEvents || []),
            newEvent,
          ];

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

          // Send notification if needed
          if (
            notificationServer &&
            (newEvent.status === 'delivered' || newEvent.status === 'exception')
          ) {
            const notification = {
              id: crypto.randomUUID(),
              type:
                newEvent.status === 'delivered'
                  ? ('success' as const)
                  : ('warning' as const),
              title: `Shipment ${newEvent.status}`,
              message: `Tracking ${trackingNumber} is ${newEvent.status}`,
              timestamp: Date.now(),
              userId: currentShipment.userId,
              tenantId: currentShipment.tenantId || undefined,
              data: {
                shipmentId: currentShipment.id,
                trackingNumber,
                status: newEvent.status,
              },
            };

            await notificationServer.sendToUser(
              currentShipment.userId,
              notification
            );
            if (currentShipment.tenantId) {
              await notificationServer.sendToTenant(
                currentShipment.tenantId,
                notification
              );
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
        params: t.Object({ carrier: t.String() }),
        body: t.Any(),
        detail: {
          tags: ['shipments'],
          summary: 'Webhook endpoint for carrier updates',
          description:
            'Receive real-time status updates from shipping carriers. Processes webhook data and updates shipment status.',
        },
      }
    )

    // Manual tracking update endpoint
    .post(
      '/:id/track',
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

          const { TrackingService } = await import('../services/tracking');
          const trackingData = await TrackingService.trackShipment(
            currentShipment.carrier,
            currentShipment.trackingNumber
          );

          if (!trackingData) {
            return { success: false, error: 'Unable to fetch tracking data' };
          }

          await db
            .update(shipment)
            .set({
              status: trackingData.status as ShipmentStatus,
              currentLocation: trackingData.currentLocation,
              estimatedDelivery: trackingData.estimatedDelivery,
              trackingEvents: trackingData.events,
              lastTracked: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(shipment.id, id));

          return {
            success: true,
            data: trackingData,
            message: 'Tracking data updated successfully',
          };
        } catch (err) {
          logger.error('Error updating tracking data', err);
          set.status = 500;
          return { success: false, error: 'Internal server error' };
        }
      },
      {
        params: t.Object({ id: t.String() }),
        detail: {
          tags: ['shipments'],
          summary: 'Manual tracking update',
          description:
            'Manually refresh tracking data from carrier APIs for a specific shipment.',
        },
      }
    )

    // Get provider status and configuration
    .get(
      '/providers',
      async ({ request: { headers }, set }) => {
        try {
          const session = await validateSession(headers);

          const allProviders = ProvidersService.getAllProviders();
          const activeProviders = ProvidersService.getActiveProviders();

          const providerStatus = Object.entries(allProviders).map(
            ([carrier, config]) => ({
              carrier,
              name: config.name,
              isActive: config.isActive,
              apiEndpoint: config.apiEndpoint,
              supportedServices: config.supportedServices,
              trackingUrlExample: config.trackingUrl('1234567890'),
              hasWebhook: !!config.webhookUrl,
            })
          );

          return {
            success: true,
            data: {
              providers: providerStatus,
              activeCount: Object.keys(activeProviders).length,
              totalCount: Object.keys(allProviders).length,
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

          const { trackingNumber, carrier } = shipmentData[0];
          const trackingUrl = ProvidersService.getTrackingUrl(
            carrier,
            trackingNumber
          );

          return {
            success: true,
            data: {
              trackingUrl,
              carrier,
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
