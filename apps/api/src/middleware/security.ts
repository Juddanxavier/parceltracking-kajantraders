/** @format */

import { Elysia } from 'elysia';
import { rateLimit } from 'elysia-rate-limit';

/**
 * Simple rate limiting presets
 */
export const RateLimitPresets = {
  api: { duration: 60000, max: 100 }, // 100 requests per minute
  public: { duration: 60000, max: 200 }, // 200 requests per minute
  strict: { duration: 60000, max: 20 }, // 20 requests per minute
  webhook: { duration: 60000, max: 300 }, // 300 requests per minute
};

/**
 * Create rate limiting middleware
 */
export function createRateLimit(preset: keyof typeof RateLimitPresets) {
  return rateLimit(RateLimitPresets[preset]);
}

/**
 * Security headers middleware
 */
export function securityHeaders() {
  return new Elysia({ name: 'security' }).onAfterHandle(({ set }) => {
    set.headers['X-Frame-Options'] = 'DENY';
    set.headers['X-Content-Type-Options'] = 'nosniff';
    set.headers['Server'] = 'API';
  });
}
