/** @format */

import type {
  SMSProvider,
  SMSMessage,
  SendResult,
  SMSProviderConfig,
} from '../../types';

export class TwilioSMSProvider implements SMSProvider {
  private accountSid: string;
  private authToken: string;
  private fromNumber: string;

  constructor(config: SMSProviderConfig) {
    if (config.type !== 'twilio') {
      throw new Error('Invalid provider type for TwilioSMSProvider');
    }
    this.accountSid = config.accountSid;
    this.authToken = config.authToken;
    this.fromNumber = config.fromNumber;
  }

  async send(message: SMSMessage): Promise<SendResult> {
    try {
      // Dynamic import to handle optional dependency
      const twilio = (await import('twilio')).default;
      const client = twilio(this.accountSid, this.authToken);

      const result = await client.messages.create({
        body: message.body,
        from: message.from || this.fromNumber,
        to: message.to,
      });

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
