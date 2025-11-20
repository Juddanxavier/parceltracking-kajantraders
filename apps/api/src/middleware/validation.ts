/** @format */

import { Elysia } from 'elysia';
import { z } from 'zod';
import { sanitizeRequestBody, sanitizeQueryParams } from '../validation';

/**
 * Validation middleware that automatically sanitizes and validates request data
 */
export const validationMiddleware = new Elysia({ name: 'validation' })
  .derive(({ body, query }) => ({
    // Sanitize request body if it exists
    sanitizedBody: body ? sanitizeRequestBody(body as any) : undefined,
    // Sanitize query parameters if they exist
    sanitizedQuery: query ? sanitizeQueryParams(query as any) : undefined,
  }))
  .macro(({ onBeforeHandle }) => ({
    // Macro for validating request body with a Zod schema
    validateBody: (schema: z.ZodSchema) => {
      onBeforeHandle(({ sanitizedBody, set }) => {
        if (!sanitizedBody) {
          set.status = 400;
          return {
            success: false,
            error: 'Request body is required',
            status: 400,
          };
        }

        try {
          const validated = schema.parse(sanitizedBody);
          return { validatedBody: validated };
        } catch (error) {
          if (error instanceof z.ZodError) {
            set.status = 400;
            return {
              success: false,
              error: 'Validation failed',
              details: error.errors.map((err) => ({
                field: err.path.join('.'),
                message: err.message,
              })),
              status: 400,
            };
          }
          throw error;
        }
      });
    },

    // Macro for validating query parameters with a Zod schema
    validateQuery: (schema: z.ZodSchema) => {
      onBeforeHandle(({ sanitizedQuery, set }) => {
        try {
          const validated = schema.parse(sanitizedQuery || {});
          return { validatedQuery: validated };
        } catch (error) {
          if (error instanceof z.ZodError) {
            set.status = 400;
            return {
              success: false,
              error: 'Query validation failed',
              details: error.errors.map((err) => ({
                field: err.path.join('.'),
                message: err.message,
              })),
              status: 400,
            };
          }
          throw error;
        }
      });
    },
  }));

/**
 * Helper function to create a validation error response
 */
export function createValidationError(
  error: z.ZodError,
  message: string = 'Validation failed'
) {
  return {
    success: false,
    error: message,
    details: error.errors.map((err) => ({
      field: err.path.join('.'),
      message: err.message,
    })),
    status: 400,
  };
}

/**
 * Helper function to validate data with a schema and return sanitized result
 */
export function validateAndSanitize<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: any } {
  try {
    const sanitized = sanitizeRequestBody(data as any);
    const validated = schema.parse(sanitized);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: createValidationError(error) };
    }
    return { success: false, error: { message: 'Unknown validation error' } };
  }
}
