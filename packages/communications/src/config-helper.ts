/** @format */

import type { TenantCommunicationConfig } from './types';

export interface CommunicationEnvConfig {
  // Tenant 1 (Domain 1)
  TENANT_1_ID: string;
  TENANT_1_DOMAIN: string;
  TENANT_1_EMAIL_PROVIDER: 'resend' | 'zeptomail';
  TENANT_1_EMAIL_API_KEY: string;
  TENANT_1_TWILIO_ACCOUNT_SID: string;
  TENANT_1_TWILIO_AUTH_TOKEN: string;
  TENANT_1_TWILIO_PHONE_NUMBER: string;
  TENANT_1_TWILIO_WHATSAPP_NUMBER: string;

  // Tenant 2 (Domain 2)
  TENANT_2_ID: string;
  TENANT_2_DOMAIN: string;
  TENANT_2_EMAIL_PROVIDER: 'resend' | 'zeptomail';
  TENANT_2_EMAIL_API_KEY: string;
  TENANT_2_TWILIO_ACCOUNT_SID: string;
  TENANT_2_TWILIO_AUTH_TOKEN: string;
  TENANT_2_TWILIO_PHONE_NUMBER: string;
  TENANT_2_TWILIO_WHATSAPP_NUMBER: string;
}

export function createConfigFromEnv(
  env: Partial<CommunicationEnvConfig>
): TenantCommunicationConfig[] {
  const configs: TenantCommunicationConfig[] = [];

  // Tenant 1 configuration
  if (env.TENANT_1_ID && env.TENANT_1_DOMAIN) {
    configs.push({
      tenantId: env.TENANT_1_ID,
      domain: env.TENANT_1_DOMAIN,
      email: {
        type: env.TENANT_1_EMAIL_PROVIDER || 'resend',
        apiKey: env.TENANT_1_EMAIL_API_KEY || '',
        domain: env.TENANT_1_DOMAIN,
      },
      sms: {
        type: 'twilio',
        accountSid: env.TENANT_1_TWILIO_ACCOUNT_SID || '',
        authToken: env.TENANT_1_TWILIO_AUTH_TOKEN || '',
        fromNumber: env.TENANT_1_TWILIO_PHONE_NUMBER || '',
      },
      whatsapp: {
        type: 'twilio',
        accountSid: env.TENANT_1_TWILIO_ACCOUNT_SID || '',
        authToken: env.TENANT_1_TWILIO_AUTH_TOKEN || '',
        fromNumber: env.TENANT_1_TWILIO_WHATSAPP_NUMBER || '',
      },
    });
  }

  // Tenant 2 configuration
  if (env.TENANT_2_ID && env.TENANT_2_DOMAIN) {
    configs.push({
      tenantId: env.TENANT_2_ID,
      domain: env.TENANT_2_DOMAIN,
      email: {
        type: env.TENANT_2_EMAIL_PROVIDER || 'resend',
        apiKey: env.TENANT_2_EMAIL_API_KEY || '',
        domain: env.TENANT_2_DOMAIN,
      },
      sms: {
        type: 'twilio',
        accountSid: env.TENANT_2_TWILIO_ACCOUNT_SID || '',
        authToken: env.TENANT_2_TWILIO_AUTH_TOKEN || '',
        fromNumber: env.TENANT_2_TWILIO_PHONE_NUMBER || '',
      },
      whatsapp: {
        type: 'twilio',
        accountSid: env.TENANT_2_TWILIO_ACCOUNT_SID || '',
        authToken: env.TENANT_2_TWILIO_AUTH_TOKEN || '',
        fromNumber: env.TENANT_2_TWILIO_WHATSAPP_NUMBER || '',
      },
    });
  }

  return configs;
}

export function validateConfig(config: TenantCommunicationConfig): string[] {
  const errors: string[] = [];

  if (!config.tenantId) {
    errors.push('tenantId is required');
  }

  if (!config.domain) {
    errors.push('domain is required');
  }

  if (!config.email.apiKey) {
    errors.push('email.apiKey is required');
  }

  if (!config.sms.accountSid) {
    errors.push('sms.accountSid is required');
  }

  if (!config.sms.authToken) {
    errors.push('sms.authToken is required');
  }

  if (!config.sms.fromNumber) {
    errors.push('sms.fromNumber is required');
  }

  if (!config.whatsapp.accountSid) {
    errors.push('whatsapp.accountSid is required');
  }

  if (!config.whatsapp.authToken) {
    errors.push('whatsapp.authToken is required');
  }

  if (!config.whatsapp.fromNumber) {
    errors.push('whatsapp.fromNumber is required');
  }

  return errors;
}
