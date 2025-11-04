/** @format */

import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().default('http://localhost:8000'),
  NEXT_PUBLIC_SOCKET_URL: z.string().default('http://localhost:8001'),
  BETTER_AUTH_SECRET: z.string().min(1, 'Better Auth secret is required'),
  BETTER_AUTH_URL: z.string().min(1, 'Better Auth URL is required'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
});

function validateEnvironment() {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.issues.map(
        (err: any) => `${err.path.join('.')}: ${err.message}`
      );
      throw new Error(
        `Environment validation failed:\n${missingVars.join('\n')}`
      );
    }
    throw error;
  }
}

export const env = validateEnvironment();

export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
