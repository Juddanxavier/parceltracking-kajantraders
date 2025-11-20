/** @format */

import Elysia, { t } from 'elysia';
import { ErrorLoggingService } from '../services/error-logging';
import { ErrorFactories } from '../middleware/error-handler';
import { logger } from '../utils/logger';

export const errorsRouter = new Elysia({ prefix: '/errors' })
  .derive(({ user }) => ({ user }))
  // Get errors with filtering
  .get(
    '/',
    async ({ query, correlationId }) => {
      try {
        const {
          correlationId: filterCorrelationId,
          errorCode,
          userId,
          tenantId,
          endpoint,
          method,
          resolved,
          startDate,
          endDate,
          limit = 50,
          offset = 0,
        } = query;

        const filter = {
          correlationId: filterCorrelationId,
          errorCode,
          userId,
          tenantId,
          endpoint,
          method,
          resolved: resolved !== undefined ? resolved === 'true' : undefined,
          startDate: startDate ? new Date(startDate) : undefined,
          endDate: endDate ? new Date(endDate) : undefined,
          limit: Math.min(Number(limit), 100), // Cap at 100
          offset: Number(offset),
        };

        const result = await ErrorLoggingService.getErrors(filter);

        return {
          success: true,
          data: result,
          correlationId,
        };
      } catch (error) {
        logger.error('Failed to get errors', error, { correlationId });
        throw ErrorFactories.database('Failed to retrieve errors', error);
      }
    },
    {
      query: t.Object({
        correlationId: t.Optional(t.String()),
        errorCode: t.Optional(t.String()),
        userId: t.Optional(t.String()),
        tenantId: t.Optional(t.String()),
        endpoint: t.Optional(t.String()),
        method: t.Optional(t.String()),
        resolved: t.Optional(t.String()),
        startDate: t.Optional(t.String()),
        endDate: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        offset: t.Optional(t.String()),
      }),
    }
  )

  // Get error by correlation ID
  .get(
    '/correlation/:correlationId',
    async ({ params, correlationId }) => {
      try {
        const error = await ErrorLoggingService.getErrorByCorrelationId(
          params.correlationId
        );

        if (!error) {
          throw ErrorFactories.notFound('Error');
        }

        return {
          success: true,
          data: error,
          correlationId,
        };
      } catch (error) {
        if (error.code === 'NOT_FOUND_ERROR') {
          throw error;
        }
        logger.error('Failed to get error by correlation ID', error, {
          correlationId,
        });
        throw ErrorFactories.database('Failed to retrieve error', error);
      }
    },
    {
      params: t.Object({
        correlationId: t.String(),
      }),
    }
  )

  // Mark error as resolved
  .patch(
    '/:errorId/resolve',
    async ({ params, body, user, correlationId }) => {
      try {
        if (!user?.id) {
          throw ErrorFactories.unauthorized();
        }

        const success = await ErrorLoggingService.resolveError(
          params.errorId,
          user.id,
          { correlationId, userId: user.id }
        );

        if (!success) {
          throw ErrorFactories.database('Failed to resolve error');
        }

        return {
          success: true,
          message: 'Error marked as resolved',
          correlationId,
        };
      } catch (error) {
        if (error.code) {
          throw error;
        }
        logger.error('Failed to resolve error', error, {
          correlationId,
          userId: user?.id,
        });
        throw ErrorFactories.database('Failed to resolve error', error);
      }
    },
    {
      params: t.Object({
        errorId: t.String(),
      }),
      body: t.Object({
        notes: t.Optional(t.String()),
      }),
    }
  )

  // Get error statistics
  .get(
    '/stats',
    async ({ query, correlationId }) => {
      try {
        const { startDate, endDate, tenantId } = query;

        const stats = await ErrorLoggingService.getErrorStats(
          startDate ? new Date(startDate) : undefined,
          endDate ? new Date(endDate) : undefined,
          tenantId
        );

        return {
          success: true,
          data: stats,
          correlationId,
        };
      } catch (error) {
        logger.error('Failed to get error statistics', error, {
          correlationId,
        });
        throw ErrorFactories.database(
          'Failed to retrieve error statistics',
          error
        );
      }
    },
    {
      query: t.Object({
        startDate: t.Optional(t.String()),
        endDate: t.Optional(t.String()),
        tenantId: t.Optional(t.String()),
      }),
    }
  )

  // Cleanup old errors (admin only)
  .delete(
    '/cleanup',
    async ({ query, user, correlationId }) => {
      try {
        // Check if user has admin role (implement your own authorization logic)
        if (!user?.role || user.role !== 'admin') {
          throw ErrorFactories.forbidden('Admin access required');
        }

        const { daysToKeep = '30' } = query;
        const days = Math.max(1, Math.min(365, Number(daysToKeep))); // Between 1 and 365 days

        const deletedCount = await ErrorLoggingService.cleanupOldErrors(days, {
          correlationId,
          userId: user.id,
        });

        return {
          success: true,
          message: `Cleaned up ${deletedCount} old error logs`,
          deletedCount,
          correlationId,
        };
      } catch (error) {
        if (error.code) {
          throw error;
        }
        logger.error('Failed to cleanup old errors', error, {
          correlationId,
          userId: user?.id,
        });
        throw ErrorFactories.database('Failed to cleanup old errors', error);
      }
    },
    {
      query: t.Object({
        daysToKeep: t.Optional(t.String()),
      }),
    }
  );
