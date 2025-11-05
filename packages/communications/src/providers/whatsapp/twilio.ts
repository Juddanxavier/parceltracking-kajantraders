/** @format */

import type {
  WhatsAppProvider,
  WhatsAppMessage,
  SendResult,
  WhatsAppProviderConfig,
} from '../../types';

export class TwilioWhatsAppProvider implements WhatsAppProvider {
  private accountSid: string;
  private authToken: string;
  private fromNumber: string;

  constructor(config: WhatsAppProviderConfig) {
    if (config.type !== 'twilio') {
      throw new Error('Invalid provider type for TwilioWhatsAppProvider');
    }
    this.accountSid = config.accountSid;
    this.authToken = config.authToken;
    this.fromNumber = config.fromNumber;
  }

  async send(message: WhatsAppMessage): Promise<SendResult> {
    try {
      // Dynamic import to handle optional dependency
      const twilio = (await import('twilio')).default;
      const client = twilio(this.accountSid, this.authToken);

      const messageData: any = {
        body: message.body,
        from: `whatsapp:${message.from || this.fromNumber}`,
        to: `whatsapp:${message.to}`,
      };

      if (message.mediaUrl) {
        messageData.mediaUrl = [message.mediaUrl];
      }

      const result = await client.messages.create(messageData);

      return {
        success: true,
        messageId: result.sid,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Unknown error occurred',
      };
    }
  }
}
