/** @format */

import type {
  EmailProvider,
  EmailMessage,
  SendResult,
  EmailProviderConfig,
} from '../../types';

export class ResendEmailProvider implements EmailProvider {
  private apiKey: string;
  private domain?: string;

  constructor(config: EmailProviderConfig) {
    if (config.type !== 'resend') {
      throw new Error('Invalid provider type for ResendEmailProvider');
    }
    this.apiKey = config.apiKey;
    this.domain = config.domain;
  }

  async send(message: EmailMessage): Promise<SendResult> {
    try {
      // Dynamic import to handle optional dependency
      const { Resend } = await import('resend');
      const resend = new Resend(this.apiKey);

      const emailData: any = {
        from: message.from,
        to: Array.isArray(message.to) ? message.to : [message.to],
        subject: message.subject,
      };

      // Add content - either html or text is required
      if (message.html) {
        emailData.html = message.html;
      }
      if (message.text) {
        emailData.text = message.text;
      }

      // Add attachments if provided
      if (message.attachments && message.attachments.length > 0) {
        emailData.attachments = message.attachments.map((att) => ({
          filename: att.filename,
          content: att.content,
        }));
      }

      const result = await resend.emails.send(emailData);

      if (result.error) {
        return {
          success: false,
          error: result.error.message,
        };
      }

      return {
        success: true,
        messageId: result.data?.id,
      };
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }
}
