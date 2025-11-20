/** @format */

import { Elysia, type Context } from 'elysia';
import { logger } from '../utils/logger';

// Error codes enum
export enum ErrorCodes {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  NOTIFICATION_ERROR = 'NOTIFICATION_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
}

// Error context interface
export interface ErrorContext {
  correlationId: string;
  userId?: string;
  tenantId?: string;
  endpoint: string;
  method: string;
  timestamp: Date;
  userAgent?: string;
  ip?: string;
}

// Structured error interface
export interface StructuredError {
  code: ErrorCodes;
  message: string;
  details?: any;
  context: ErrorContext;
  stack?: string;
}

// Application error class
export class ApplicationError extends Error {
  public readonly code: ErrorCodes;
  public readonly statusCode: number;
  public readonly details?: any;
  public readonly context?: Partial<ErrorContext>;

  constructor(
    code: ErrorCodes,
    message: string,
    statusCode: number = 500,
    details?: any,
    context?: Partial<ErrorContext>
  ) {
    super(message);
    this.name = 'ApplicationError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.context = context;
  }
}

// Error handler class
export class ErrorHandler {
  static handle(error: Error, context: ErrorContext): StructuredError {
    let structuredError: StructuredError;

    if (error instanceof ApplicationError) {
      structuredError = {
        code: error.code,
        message: error.message,
        details: error.details,
        context: { ...context, ...error.context },
        stack: error.stack,
      };
    } else {
      // Handle unknown errors
      structuredError = {
        code: ErrorCodes.INTERNAL_SERVER_ERROR,
        message: error.message || 'An unexpected error occurred',
        details: error,
        context,
        stack: error.stack,
      };
    }

    return structuredError;
  }

  static logError(error: StructuredError): void {
    logger.error('Application error occurred', {
      code: error.code,
      message: error.message,
      details: error.details,
      context: error.context,
      stack: error.stack,
    });
  }

  static createResponse(error: StructuredError): {
    error: {
      code: string;
      message: string;
      correlationId: string;
      timestamp: string;
      details?: any;
    };
  } {
    // Don't expose sensitive information in production
    const isProduction = process.env.NODE_ENV === 'production';

    return {
      error: {
        code: error.code,
        message: error.message,
        correlationId: error.context.correlationId,
        timestamp: error.context.timestamp.toISOString(),
        ...((!isProduction || error.code === ErrorCodes.VALIDATION_ERROR) && {
          details: error.details,
        }),
      },
    };
  }

  static getStatusCode(error: Error): number {
    if (error instanceof ApplicationError) {
      return error.statusCode;
    }

    // Default status codes for different error types
    if (error.name === 'ValidationError') return 400;
    if (error.message.includes('not found')) return 404;
    if (error.message.includes('unauthorized')) return 401;
    if (error.message.includes('forbidden')) return 403;

    return 500;
  }
}

// Correlation ID generator
export function generateCorrelationId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Extract error context from Elysia context
export function extractErrorContext(
  ctx: any,
  correlationId?: string
): ErrorContext {
  const request = ctx.request || ctx;

  return {
    correlationId: correlationId || generateCorrelationId(),
    userId: ctx.user?.id,
    tenantId: ctx.user?.tenantId,
    endpoint: request.url || ctx.path || 'unknown',
    method: request.method || ctx.method || 'unknown',
    timestamp: new Date(),
    userAgent:
      request.headers?.get?.('user-agent') || ctx.headers?.['user-agent'],
    ip:
      request.headers?.get?.('x-forwarded-for') ||
      request.headers?.get?.('x-real-ip') ||
      ctx.headers?.['x-forwarded-for'] ||
      ctx.headers?.['x-real-ip'] ||
      'unknown',
  };
}

// Error middleware factory for Elysia
export function createErrorMiddleware() {
  return new Elysia({ name: 'error-handler' }).onError(
    async ({ error, set, request, path, body, store }) => {
      // Get correlation ID from store (set by correlation middleware)
      const correlationId =
        (store as any).correlationId || generateCorrelationId();

      // Get user from store (set by auth middleware)
      const user = (store as any).user;

      const context: ErrorContext = {
        correlationId,
        userId: user?.id,
        tenantId: user?.tenantId,
        endpoint: path || new URL(request.url).pathname || 'unknown',
        method: request?.method || 'unknown',
        timestamp: new Date(),
        userAgent: request?.headers?.get?.('user-agent') || undefined,
        ip:
          request?.headers?.get?.('x-forwarded-for') ||
          request?.headers?.get?.('x-real-ip') ||
          request?.headers?.get?.('cf-connecting-ip') ||
          undefined,
      };

      // Convert Elysia error to standard Error if needed
      const standardError =
        error instanceof Error ? error : new Error(String(error));

      const structuredError = ErrorHandler.handle(standardError, context);
      ErrorHandler.logError(structuredError);

      // Log error to database (async, don't wait for it)
      setImmediate(async () => {
        try {
          const { ErrorLoggingService } = await import(
            '../services/error-logging'
          );
          await ErrorLoggingService.logError(structuredError, body, {
            correlationId,
          });
        } catch {
          // Silently fail database logging to avoid infinite loops
        }
      });

      const statusCode = ErrorHandler.getStatusCode(standardError);
      set.status = statusCode;
      set.headers['x-correlation-id'] = correlationId;

      return ErrorHandler.createResponse(structuredError);
    }
  );
}

// Predefined error factories
export const ErrorFactories = {
  validation: (
    message: string,
    details?: any,
    context?: Partial<ErrorContext>
  ) =>
    new ApplicationError(
      ErrorCodes.VALIDATION_ERROR,
      message,
      400,
      details,
      context
    ),

  notFound: (resource: string, context?: Partial<ErrorContext>) =>
    new ApplicationError(
      ErrorCodes.NOT_FOUND_ERROR,
      `${resource} not found`,
      404,
      undefined,
      context
    ),

  unauthorized: (
    message: string = 'Authentication required',
    context?: Partial<ErrorContext>
  ) =>
    new ApplicationError(
      ErrorCodes.AUTHENTICATION_ERROR,
      message,
      401,
      undefined,
      context
    ),

  forbidden: (
    message: string = 'Access denied',
    context?: Partial<ErrorContext>
  ) =>
    new ApplicationError(
      ErrorCodes.AUTHORIZATION_ERROR,
      message,
      403,
      undefined,
      context
    ),

  database: (message: string, details?: any, context?: Partial<ErrorContext>) =>
    new ApplicationError(
      ErrorCodes.DATABASE_ERROR,
      message,
      500,
      details,
      context
    ),

  externalService: (
    service: string,
    message: string,
    details?: any,
    context?: Partial<ErrorContext>
  ) =>
    new ApplicationError(
      ErrorCodes.EXTERNAL_SERVICE_ERROR,
      `${service} service error: ${message}`,
      502,
      details,
      context
    ),

  rateLimit: (
    message: string = 'Rate limit exceeded',
    context?: Partial<ErrorContext>
  ) =>
    new ApplicationError(
      ErrorCodes.RATE_LIMIT_ERROR,
      message,
      429,
      undefined,
      context
    ),
};
