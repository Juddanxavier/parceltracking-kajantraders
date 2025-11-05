/** @format */

// Main exports
export { CommunicationManager } from './manager';
export { ProviderFactory } from './factory';
export { createConfigFromEnv, validateConfig } from './config-helper';
export type { CommunicationEnvConfig } from './config-helper';

// Type exports
export type {
  EmailMessage,
  SMSMessage,
  WhatsAppMessage,
  EmailProviderConfig,
  SMSProviderConfig,
  WhatsAppProviderConfig,
  TenantCommunicationConfig,
  SendResult,
  EmailProvider,
  SMSProvider,
  WhatsAppProvider,
} from './types';

// Schema exports for validation
export {
  EmailMessageSchema,
  SMSMessageSchema,
  WhatsAppMessageSchema,
} from './types';

// Provider exports
export { ResendEmailProvider } from './providers/email/resend';
export { ZeptoMailEmailProvider } from './providers/email/zeptomail';
export { TwilioSMSProvider } from './providers/sms/twilio';
export { TwilioWhatsAppProvider } from './providers/whatsapp/twilio';
