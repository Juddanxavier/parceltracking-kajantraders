/** @format */

import { treaty } from '@elysiajs/eden';
import type { App } from '../../apps/api/src';

// Get the base URL for API calls
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    // In browser, use the current origin with /api path for Next.js proxy
    const baseUrl = `${window.location.origin}/api`;

    // Validate the base URL format
    try {
      new URL(baseUrl);
      return baseUrl;
    } catch (error) {
      console.error('Invalid base URL generated:', baseUrl);
      // Fallback to direct API URL in development
      return 'http://localhost:8000';
    }
  }
  // Server-side, use direct API URL
  return process.env.API_BASE_URL || 'http://localhost:8000';
};

// Eden Treaty API client (type-safe)
export const api = treaty<App>(getApiBaseUrl(), {
  fetch: {
    credentials: 'include',
  },
});
