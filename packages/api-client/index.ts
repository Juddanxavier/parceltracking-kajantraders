/** @format */

import { treaty } from '@elysiajs/eden';
import type { App } from '../../apps/api/src';

// Get the base URL for API calls
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    // In browser, use environment variable or fallback
    return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
  }
  // Server-side, use environment variable or fallback
  return (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:8000'
  );
};

// Eden Treaty API client (type-safe)
export const api = treaty<App>(getApiBaseUrl(), {
  fetch: {
    credentials: 'include',
  },
});
