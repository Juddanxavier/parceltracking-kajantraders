/** @format */

import type {
  EmailProvider,
  SMSProvider,
  WhatsAppProvider,
  EmailProviderConfig,
  SMSProviderConfig,
  WhatsAppProviderConfig,
} from './types';

import { ResendEmailProvider } from './providers/email/resend';
import { ZeptoMailEmailProvider } from './providers/email/zeptomail';
import { TwilioSMSProvider } from './providers/sms/twilio';
import { TwilioWhatsAppProvider } from './providers/whatsapp/twilio';

export class ProviderFactory {
  static createEmailProvider(config: EmailProviderConfig): EmailProvider {
    switch (config.type) {
      case 'resend':
        return new ResendEmailProvider(config);
      case 'zeptomail':
        return new ZeptoMailEmailProvider(config);
      default:
        throw new Error(`Unsupported email provider: ${config.type}`);
    }
  }

  static createSMSProvider(config: SMSProviderConfig): SMSProvider {
    switch (config.type) {
      case 'twilio':
        return new TwilioSMSProvider(config);
      default:
        throw new Error(`Unsupported SMS provider: ${config.type}`);
    }
  }

  static createWhatsAppProvider(
    config: WhatsAppProviderConfig
  ): WhatsAppProvider {
    switch (config.type) {
      case 'twilio':
        return new TwilioWhatsAppProvider(config);
      default:
        throw new Error(`Unsupported WhatsApp provider: ${config.type}`);
    }
  }
}
