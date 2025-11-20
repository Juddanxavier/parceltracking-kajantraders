/** @format */

import { eq, and, desc, count, gte, lte } from 'drizzle-orm';
import { db } from '../db/client';
import {
  errorLog,
  type NewErrorLog,
  type ErrorLog,
} from '../db/schema/error-log';
import { StructuredError, ErrorContext } from '../middleware/error-handler';
import { logger, LogContext } from '../utils/logger';
import { withDatabaseRetry } from '../utils/database-retry';

export interface ErrorLogFilter {
  correlationId?: string;
  errorCode?: string;
  userId?: string;
  tenantId?: string;
  endpoint?: string;
  method?: string;
  resolved?: boolean;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export class ErrorLoggingService {
  // Log error to database
  static async logError(
    error: StructuredError,
    requestBody?: any,
    context?: LogContext
  ): Promise<string | null> {
    try {
      const errorLogEntry: NewErrorLog = {
        correlationId: error.context.correlationId,
        errorCode: error.code,
        errorMessage: error.message,
        errorDetails: error.details ? JSON.stringify(error.details) : null,
        stackTrace: error.stack,
        userId: error.context.userId,
        tenantId: error.context.tenantId,
        endpoint: error.context.endpoint,
        method: error.context.method,
        requestBody: requestBody ? JSON.stringify(requestBody) : null,
        userAgent: error.context.userAgent,
        ipAddress: error.context.ip,
        statusCode: this.getStatusCodeFromError(error),
      };

      const result = await withDatabaseRetry(async () => {
        const [inserted] = await db
          .insert(errorLog)
          .values(errorLogEntry)
          .returning({ id: errorLog.id });
        return inserted;
      });

      logger.debug(
        'Error logged to database',
        { errorLogId: result.id, correlationId: error.context.correlationId },
        context
      );

      return result.id;
    } catch (dbError) {
      // Don't throw here to avoid infinite loops
      logger.error('Failed to log error to database', dbError, {
        ...context,
        originalError: error.message,
      });
      return null;
    }
  }

  // Get errors with filtering
  static async getErrors(filter: ErrorLogFilter = {}): Promise<{
    errors: ErrorLog[];
    total: number;
  }> {
    const {
      correlationId,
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
    } = filter;

    return withDatabaseRetry(async () => {
      const conditions = [];

      if (correlationId)
        conditions.push(eq(errorLog.correlationId, correlationId));
      if (errorCode) conditions.push(eq(errorLog.errorCode, errorCode));
      if (userId) conditions.push(eq(errorLog.userId, userId));
      if (tenantId) conditions.push(eq(errorLog.tenantId, tenantId));
      if (endpoint) conditions.push(eq(errorLog.endpoint, endpoint));
      if (method) conditions.push(eq(errorLog.method, method));
      if (resolved !== undefined)
        conditions.push(eq(errorLog.resolved, resolved));
      if (startDate) conditions.push(gte(errorLog.createdAt, startDate));
      if (endDate) conditions.push(lte(errorLog.createdAt, endDate));

      const whereClause =
        conditions.length > 0 ? and(...conditions) : undefined;

      const [errors, totalResult] = await Promise.all([
        db
          .select()
          .from(errorLog)
          .where(whereClause)
          .orderBy(desc(errorLog.createdAt))
          .limit(limit)
          .offset(offset),

        db.select({ count: count() }).from(errorLog).where(whereClause),
      ]);

      return {
        errors,
        total: totalResult[0].count,
      };
    });
  }

  // Get error by correlation ID
  static async getErrorByCorrelationId(
    correlationId: string
  ): Promise<ErrorLog | null> {
    return withDatabaseRetry(async () => {
      const [error] = await db
        .select()
        .from(errorLog)
        .where(eq(errorLog.correlationId, correlationId))
        .limit(1);

      return error || null;
    });
  }

  // Mark error as resolved
  static async resolveError(
    errorId: string,
    resolvedBy: string,
    context?: LogContext
  ): Promise<boolean> {
    try {
      await withDatabaseRetry(async () => {
        await db
          .update(errorLog)
          .set({
            resolved: true,
            resolvedAt: new Date(),
            resolvedBy,
            updatedAt: new Date(),
          })
          .where(eq(errorLog.id, errorId));
      });

      logger.info('Error marked as resolved', { errorId, resolvedBy }, context);

      return true;
    } catch (error) {
      logger.error('Failed to resolve error', error, {
        ...context,
        errorId,
        resolvedBy,
      });
      return false;
    }
  }

  // Get error statistics
  static async getErrorStats(
    startDate?: Date,
    endDate?: Date,
    tenantId?: string
  ): Promise<{
    totalErrors: number;
    resolvedErrors: number;
    unresolvedErrors: number;
    errorsByCode: Record<string, number>;
    errorsByEndpoint: Record<string, number>;
  }> {
    return withDatabaseRetry(async () => {
      const conditions = [];

      if (startDate) conditions.push(gte(errorLog.createdAt, startDate));
      if (endDate) conditions.push(lte(errorLog.createdAt, endDate));
      if (tenantId) conditions.push(eq(errorLog.tenantId, tenantId));

      const whereClause =
        conditions.length > 0 ? and(...conditions) : undefined;

      const [
        totalResult,
        resolvedResult,
        errorsByCodeResult,
        errorsByEndpointResult,
      ] = await Promise.all([
        db.select({ count: count() }).from(errorLog).where(whereClause),

        db
          .select({ count: count() })
          .from(errorLog)
          .where(
            whereClause
              ? and(whereClause, eq(errorLog.resolved, true))
              : eq(errorLog.resolved, true)
          ),

        db
          .select({
            errorCode: errorLog.errorCode,
            count: count(),
          })
          .from(errorLog)
          .where(whereClause)
          .groupBy(errorLog.errorCode),

        db
          .select({
            endpoint: errorLog.endpoint,
            count: count(),
          })
          .from(errorLog)
          .where(whereClause)
          .groupBy(errorLog.endpoint),
      ]);

      const totalErrors = totalResult[0].count;
      const resolvedErrors = resolvedResult[0].count;

      return {
        totalErrors,
        resolvedErrors,
        unresolvedErrors: totalErrors - resolvedErrors,
        errorsByCode: errorsByCodeResult.reduce(
          (acc, item) => {
            acc[item.errorCode] = item.count;
            return acc;
          },
          {} as Record<string, number>
        ),
        errorsByEndpoint: errorsByEndpointResult.reduce(
          (acc, item) => {
            if (item.endpoint) {
              acc[item.endpoint] = item.count;
            }
            return acc;
          },
          {} as Record<string, number>
        ),
      };
    });
  }

  // Clean up old error logs
  static async cleanupOldErrors(
    daysToKeep: number = 30,
    context?: LogContext
  ): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    try {
      const result = await withDatabaseRetry(async () => {
        const deleted = await db
          .delete(errorLog)
          .where(lte(errorLog.createdAt, cutoffDate))
          .returning({ id: errorLog.id });

        return deleted.length;
      });

      logger.info(
        `Cleaned up ${result} old error logs`,
        { daysToKeep, cutoffDate: cutoffDate.toISOString() },
        context
      );

      return result;
    } catch (error) {
      logger.error('Failed to cleanup old error logs', error, {
        ...context,
        daysToKeep,
      });
      return 0;
    }
  }

  private static getStatusCodeFromError(error: StructuredError): number {
    // Map error codes to HTTP status codes
    switch (error.code) {
      case 'VALIDATION_ERROR':
        return 400;
      case 'AUTHENTICATION_ERROR':
        return 401;
      case 'AUTHORIZATION_ERROR':
        return 403;
      case 'NOT_FOUND_ERROR':
        return 404;
      case 'RATE_LIMIT_ERROR':
        return 429;
      case 'EXTERNAL_SERVICE_ERROR':
        return 502;
      case 'DATABASE_ERROR':
      case 'NOTIFICATION_ERROR':
      case 'INTERNAL_SERVER_ERROR':
      default:
        return 500;
    }
  }
}
