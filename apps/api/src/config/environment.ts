/** @format */

import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'Database URL is required'),
  PORT: z.coerce.number().default(8000),
  HOST: z.string().default('localhost'),
  SOCKET_PORT: z.coerce.number().default(8001),
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:3001'),
  BETTER_AUTH_SECRET: z.string().min(1, 'Better Auth secret is required'),
  BETTER_AUTH_URL: z.string().min(1, 'Better Auth URL is required'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
  CLEANUP_INTERVAL_HOURS: z.coerce.number().default(24),

  // Tracking Provider APIs
  FEDEX_API_KEY: z.string().optional(),
  FEDEX_API_SECRET: z.string().optional(),
  FEDEX_API_ENDPOINT: z.string().default('https://apis.fedex.com'),
  FEDEX_WEBHOOK_URL: z.string().optional(),

  UPS_API_KEY: z.string().optional(),
  UPS_API_SECRET: z.string().optional(),
  UPS_API_ENDPOINT: z.string().default('https://onlinetools.ups.com/api'),
  UPS_WEBHOOK_URL: z.string().optional(),

  DHL_API_KEY: z.string().optional(),
  DHL_API_ENDPOINT: z.string().default('https://api-eu.dhl.com'),
  DHL_WEBHOOK_URL: z.string().optional(),

  USPS_API_KEY: z.string().optional(),
  USPS_API_ENDPOINT: z.string().default('https://secure.shippingapis.com'),
  USPS_WEBHOOK_URL: z.string().optional(),

  // Shippo (Multi-carrier API)
  SHIPPO_API_KEY: z.string().optional(),
  SHIPPO_API_ENDPOINT: z.string().default('https://api.goshippo.com/v1'),
  SHIPPO_WEBHOOK_URL: z.string().optional(),

  // Communication Providers - Tenant 1
  TENANT_1_ID: z.string().optional(),
  TENANT_1_DOMAIN: z.string().optional(),
  TENANT_1_EMAIL_PROVIDER: z.enum(['resend', 'zeptomail']).optional(),
  TENANT_1_EMAIL_API_KEY: z.string().optional(),
  TENANT_1_TWILIO_ACCOUNT_SID: z.string().optional(),
  TENANT_1_TWILIO_AUTH_TOKEN: z.string().optional(),
  TENANT_1_TWILIO_PHONE_NUMBER: z.string().optional(),
  TENANT_1_TWILIO_WHATSAPP_NUMBER: z.string().optional(),

  // Communication Providers - Tenant 2
  TENANT_2_ID: z.string().optional(),
  TENANT_2_DOMAIN: z.string().optional(),
  TENANT_2_EMAIL_PROVIDER: z.enum(['resend', 'zeptomail']).optional(),
  TENANT_2_EMAIL_API_KEY: z.string().optional(),
  TENANT_2_TWILIO_ACCOUNT_SID: z.string().optional(),
  TENANT_2_TWILIO_AUTH_TOKEN: z.string().optional(),
  TENANT_2_TWILIO_PHONE_NUMBER: z.string().optional(),
  TENANT_2_TWILIO_WHATSAPP_NUMBER: z.string().optional(),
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
