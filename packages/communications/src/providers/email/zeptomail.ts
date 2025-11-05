/** @format */

import type {
  EmailProvider,
  EmailMessage,
  SendResult,
  EmailProviderConfig,
} from '../../types';

export class ZeptoMailEmailProvider implements EmailProvider {
  private apiKey: string;
  private domain?: string;

  constructor(config: EmailProviderConfig) {
    if (config.type !== 'zeptomail') {
      throw new Error('Invalid provider type for ZeptoMailEmailProvider');
    }
    this.apiKey = config.apiKey;
    this.domain = config.domain;
  }

  async send(message: EmailMessage): Promise<SendResult> {
    try {
      // Dynamic import to handle optional dependency
      const axios = (await import('axios')).default;

      const recipients = Array.isArray(message.to)
        ? message.to.map((email) => ({ email_address: { address: email } }))
        : [{ email_address: { address: message.to } }];

      const payload = {
        from: { address: message.from },
        to: recipients,
        subject: message.subject,
        htmlbody: message.html,
        textbody: message.text,
        attachments: message.attachments?.map((att) => ({
          name: att.filename,
          content: att.content,
          mime_type: att.contentType || 'application/octet-stream',
        })),
      };

      const response = await axios.post(
        'https://api.zeptomail.com/v1.1/email',
        payload,
        {
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Zoho-enczapikey ${this.apiKey}`,
          },
        }
      );

      return {
        success: true,
        messageId: response.data.data?.[0]?.message_id,
      };
    } catch (error: any) {
      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          'Unknown error occurred',
      };
    }
  }
}
