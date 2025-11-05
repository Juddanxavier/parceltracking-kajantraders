/** @format */

import { z } from 'zod';

// Base message types
export const EmailMessageSchema = z.object({
  to: z.union([z.string(), z.array(z.string())]),
  from: z.string(),
  subject: z.string(),
  html: z.string().optional(),
  text: z.string().optional(),
  attachments: z
    .array(
      z.object({
        filename: z.string(),
        content: z.string(),
        contentType: z.string().optional(),
      })
    )
    .optional(),
});

export const SMSMessageSchema = z.object({
  to: z.string(),
  from: z.string(),
  body: z.string(),
});

export const WhatsAppMessageSchema = z.object({
  to: z.string(),
  from: z.string(),
  body: z.string(),
  mediaUrl: z.string().optional(),
});

export type EmailMessage = z.infer<typeof EmailMessageSchema>;
export type SMSMessage = z.infer<typeof SMSMessageSchema>;
export type WhatsAppMessage = z.infer<typeof WhatsAppMessageSchema>;

// Provider configuration types
export interface EmailProviderConfig {
  type: 'resend' | 'zeptomail';
  apiKey: string;
  domain?: string;
}

export interface SMSProviderConfig {
  type: 'twilio';
  accountSid: string;
  authToken: string;
  fromNumber: string;
}

export interface WhatsAppProviderConfig {
  type: 'twilio';
  accountSid: string;
  authToken: string;
  fromNumber: string;
}

// Tenant configuration
export interface TenantCommunicationConfig {
  tenantId: string;
  domain: string;
  email: EmailProviderConfig;
  sms: SMSProviderConfig;
  whatsapp: WhatsAppProviderConfig;
}

// Response types
export interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

// Provider interfaces
export interface EmailProvider {
  send(message: EmailMessage): Promise<SendResult>;
}

export interface SMSProvider {
  send(message: SMSMessage): Promise<SendResult>;
}

export interface WhatsAppProvider {
  send(message: WhatsAppMessage): Promise<SendResult>;
}
