/** @format */

import type {
  TenantCommunicationConfig,
  EmailMessage,
  SMSMessage,
  WhatsAppMessage,
  SendResult,
  EmailProvider,
  SMSProvider,
  WhatsAppProvider,
} from './types';
import { ProviderFactory } from './factory';

export class CommunicationManager {
  private tenantConfigs: Map<string, TenantCommunicationConfig> = new Map();
  private domainToTenant: Map<string, string> = new Map();

  // Provider caches to avoid recreating instances
  private emailProviders: Map<string, EmailProvider> = new Map();
  private smsProviders: Map<string, SMSProvider> = new Map();
  private whatsappProviders: Map<string, WhatsAppProvider> = new Map();

  constructor(configs: TenantCommunicationConfig[] = []) {
    this.loadConfigs(configs);
  }

  loadConfigs(configs: TenantCommunicationConfig[]) {
    this.tenantConfigs.clear();
    this.domainToTenant.clear();
    this.clearProviderCaches();

    for (const config of configs) {
      this.tenantConfigs.set(config.tenantId, config);
      this.domainToTenant.set(config.domain, config.tenantId);
    }
  }

  private clearProviderCaches() {
    this.emailProviders.clear();
    this.smsProviders.clear();
    this.whatsappProviders.clear();
  }

  private getTenantByDomain(domain: string): string | undefined {
    return this.domainToTenant.get(domain);
  }

  private getTenantConfig(
    tenantId: string
  ): TenantCommunicationConfig | undefined {
    return this.tenantConfigs.get(tenantId);
  }

  private getEmailProvider(tenantId: string): EmailProvider {
    if (this.emailProviders.has(tenantId)) {
      return this.emailProviders.get(tenantId)!;
    }

    const config = this.getTenantConfig(tenantId);
    if (!config) {
      throw new Error(`No configuration found for tenant: ${tenantId}`);
    }

    const provider = ProviderFactory.createEmailProvider(config.email);
    this.emailProviders.set(tenantId, provider);
    return provider;
  }

  private getSMSProvider(tenantId: string): SMSProvider {
    if (this.smsProviders.has(tenantId)) {
      return this.smsProviders.get(tenantId)!;
    }

    const config = this.getTenantConfig(tenantId);
    if (!config) {
      throw new Error(`No configuration found for tenant: ${tenantId}`);
    }

    const provider = ProviderFactory.createSMSProvider(config.sms);
    this.smsProviders.set(tenantId, provider);
    return provider;
  }

  private getWhatsAppProvider(tenantId: string): WhatsAppProvider {
    if (this.whatsappProviders.has(tenantId)) {
      return this.whatsappProviders.get(tenantId)!;
    }

    const config = this.getTenantConfig(tenantId);
    if (!config) {
      throw new Error(`No configuration found for tenant: ${tenantId}`);
    }

    const provider = ProviderFactory.createWhatsAppProvider(config.whatsapp);
    this.whatsappProviders.set(tenantId, provider);
    return provider;
  }

  // Public methods for sending messages
  async sendEmail(
    message: EmailMessage,
    tenantId?: string,
    domain?: string
  ): Promise<SendResult> {
    const resolvedTenantId =
      tenantId || (domain ? this.getTenantByDomain(domain) : undefined);

    if (!resolvedTenantId) {
      return {
        success: false,
        error: 'Unable to determine tenant for email sending',
      };
    }

    try {
      const provider = this.getEmailProvider(resolvedTenantId);
      return await provider.send(message);
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  async sendSMS(
    message: SMSMessage,
    tenantId?: string,
    domain?: string
  ): Promise<SendResult> {
    const resolvedTenantId =
      tenantId || (domain ? this.getTenantByDomain(domain) : undefined);

    if (!resolvedTenantId) {
      return {
        success: false,
        error: 'Unable to determine tenant for SMS sending',
      };
    }

    try {
      const provider = this.getSMSProvider(resolvedTenantId);
      return await provider.send(message);
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  async sendWhatsApp(
    message: WhatsAppMessage,
    tenantId?: string,
    domain?: string
  ): Promise<SendResult> {
    const resolvedTenantId =
      tenantId || (domain ? this.getTenantByDomain(domain) : undefined);

    if (!resolvedTenantId) {
      return {
        success: false,
        error: 'Unable to determine tenant for WhatsApp sending',
      };
    }

    try {
      const provider = this.getWhatsAppProvider(resolvedTenantId);
      return await provider.send(message);
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  // Utility methods
  getTenantDomains(): string[] {
    return Array.from(this.domainToTenant.keys());
  }

  getTenantIds(): string[] {
    return Array.from(this.tenantConfigs.keys());
  }

  hasTenant(tenantId: string): boolean {
    return this.tenantConfigs.has(tenantId);
  }

  hasDomain(domain: string): boolean {
    return this.domainToTenant.has(domain);
  }
}
