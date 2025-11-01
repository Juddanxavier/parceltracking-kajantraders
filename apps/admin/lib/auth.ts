/** @format */

import { createAuthClient } from 'better-auth/react';

export const auth = createAuthClient({
  baseURL: process.env.BASE_ADMIN_URL || 'http://localhost:8000',
});
