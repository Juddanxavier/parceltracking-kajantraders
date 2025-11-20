/** @format */

import Elysia from 'elysia';
import { generateCorrelationId } from './error-handler';
import { logger } from '../utils/logger';

// Enhanced correlation ID middleware for Elysia
export function createCorrelationIdMiddleware() {
  return new Elysia({ name: 'correlation-id' }).derive(
    ({ request, set, store }) => {
      // Check if correlation ID already exists in headers
      let correlationId =
        request.headers.get('x-correlation-id') ||
        request.headers.get('x-request-id');

      // Generate new correlation ID if not provided
      if (!correlationId) {
        correlationId = generateCorrelationId();
      }

      // Add correlation ID to response headers
      set.headers['x-correlation-id'] = correlationId;

      // Store correlation ID in store for other middleware to access
      (store as any).correlationId = correlationId;

      // Log request start with security context
      const url = new URL(request.url);
      const requestInfo = {
        correlationId,
        method: request.method,
        path: url.pathname,
        query: url.search,
        userAgent: request.headers.get('user-agent'),
        ip:
          request.headers.get('x-forwarded-for') ||
          request.headers.get('x-real-ip') ||
          request.headers.get('cf-connecting-ip') ||
          'unknown',
        timestamp: new Date().toISOString(),
        origin: request.headers.get('origin'),
        referer: request.headers.get('referer'),
      };

      logger.debug('Request started', requestInfo);

      // Return correlation ID and request start time for use in handlers
      return {
        correlationId,
        requestStartTime: Date.now(),
        requestInfo,
      };
    }
  );
}

// Request logging middleware
export function createRequestLoggingMiddleware() {
  return new Elysia({ name: 'request-logging' })
    .derive(() => {
      const startTime = Date.now();
      return { startTime };
    })
    .onAfterHandle(({ request, set, path, startTime, store }) => {
      const duration = Date.now() - (startTime || Date.now());
      const statusCode = set?.status || 200;

      // Get correlation ID and user from store
      const correlationId = (store as any).correlationId;
      const user = (store as any).user;

      // Import logger here to avoid circular dependencies
      const { logger } = require('../utils/logger');

      logger.logRequest({
        correlationId,
        userId: user?.id,
        tenantId: user?.tenantId,
        endpoint: path || new URL(request.url).pathname || 'unknown',
        method: request?.method || 'unknown',
        statusCode,
        duration,
        userAgent: request?.headers?.get?.('user-agent') || undefined,
        ip:
          request?.headers?.get?.('x-forwarded-for') ||
          request?.headers?.get?.('x-real-ip') ||
          request?.headers?.get?.('cf-connecting-ip') ||
          undefined,
      });
    });
}
