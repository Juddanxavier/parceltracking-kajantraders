/**
 * TemplateService - Manages notification templates with tenant override support
 *
 * Features:
 * - Type-safe template rendering
 * - Tenant-specific template overrides
 * - Fallback to default templates
 * - Variable validation
 *
 * @format
 */

import { TemplateRenderer, type RenderOptions } from './renderer';
import { defaultTemplates } from './defaults';
import type {
  NotificationTemplateType,
  CommunicationChannel,
  TemplateVariables,
} from './types';

/**
 * Tenant template override structure
 */
type TenantTemplates = Partial<
  Record<
    NotificationTemplateType,
    Partial<Record<CommunicationChannel, string>>
  >
>;

/**
 * TemplateService class for managing and rendering notification templates
 */
export class TemplateService {
  private renderer: TemplateRenderer;
  private tenantOverrides: Map<string, TenantTemplates>;

  constructor() {
    this.renderer = new TemplateRenderer();
    this.tenantOverrides = new Map();
  }

  /**
   * Register tenant-specific template overrides
   *
   * @param tenantId - Unique identifier for the tenant
   * @param templates - Template overrides for the tenant
   *
   * @example
   * ```typescript
   * templateService.setTenantTemplates('tenant-123', {
   *   'shipment-status-update': {
   *     'email-html': '<html>Custom template...</html>',
   *     'sms': 'Custom SMS: {{trackingNumber}}'
   *   }
   * });
   * ```
   */
  setTenantTemplates(tenantId: string, templates: TenantTemplates): void {
    this.tenantOverrides.set(tenantId, templates);
  }

  /**
   * Get tenant-specific templates
   *
   * @param tenantId - Unique identifier for the tenant
   * @returns Tenant templates or undefined if not found
   */
  getTenantTemplates(tenantId: string): TenantTemplates | undefined {
    return this.tenantOverrides.get(tenantId);
  }

  /**
   * Remove tenant-specific template overrides
   *
   * @param tenantId - Unique identifier for the tenant
   * @returns True if templates were removed, false if tenant had no overrides
   */
  removeTenantTemplates(tenantId: string): boolean {
    return this.tenantOverrides.delete(tenantId);
  }

  /**
   * Clear all tenant overrides
   */
  clearAllTenantTemplates(): void {
    this.tenantOverrides.clear();
  }

  /**
   * Render a notification template with type-safe variable substitution
   *
   * @param type - Notification template type
   * @param channel - Communication channel
   * @param data - Template variables (type-checked based on template type)
   * @param tenantId - Optional tenant ID for custom templates
   * @param options - Optional rendering options
   * @returns Rendered template string
   * @throws Error if template is not found or rendering fails
   *
   * @example
   * ```typescript
   * const message = templateService.render(
   *   'shipment-status-update',
   *   'email-html',
   *   {
   *     customerName: 'John Doe',
   *     trackingNumber: 'TRK123',
   *     status: 'In Transit',
   *     trackingUrl: 'https://example.com/track/TRK123',
   *     domain: 'example.com'
   *   },
   *   'tenant-123'
   * );
   * ```
   */
  render<T extends NotificationTemplateType>(
    type: T,
    channel: CommunicationChannel,
    data: TemplateVariables[T],
    tenantId?: string,
    options?: RenderOptions
  ): string {
    // Get the template (tenant override or default)
    const template = this.getTemplate(type, channel, tenantId);

    if (!template) {
      throw new Error(
        `Template not found for type "${type}" and channel "${channel}"`
      );
    }

    // Render the template with the provided data
    try {
      return this.renderer.render(
        template,
        data as Record<string, any>,
        options
      );
    } catch (error) {
      throw new Error(
        `Failed to render template "${type}" for channel "${channel}": ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  /**
   * Get a template with fallback logic: tenant override → default template
   *
   * @param type - Notification template type
   * @param channel - Communication channel
   * @param tenantId - Optional tenant ID
   * @returns Template string or undefined if not found
   */
  private getTemplate(
    type: NotificationTemplateType,
    channel: CommunicationChannel,
    tenantId?: string
  ): string | undefined {
    // Check tenant override first
    if (tenantId) {
      const tenantTemplates = this.tenantOverrides.get(tenantId);
      const tenantTemplate = tenantTemplates?.[type]?.[channel];

      if (tenantTemplate) {
        return tenantTemplate;
      }
    }

    // Fall back to default template
    return defaultTemplates[type]?.[channel];
  }

  /**
   * Check if a template exists for the given type and channel
   *
   * @param type - Notification template type
   * @param channel - Communication channel
   * @param tenantId - Optional tenant ID
   * @returns True if template exists
   */
  hasTemplate(
    type: NotificationTemplateType,
    channel: CommunicationChannel,
    tenantId?: string
  ): boolean {
    return this.getTemplate(type, channel, tenantId) !== undefined;
  }

  /**
   * Get all available channels for a template type
   *
   * @param type - Notification template type
   * @param tenantId - Optional tenant ID
   * @returns Array of available communication channels
   */
  getAvailableChannels(
    type: NotificationTemplateType,
    tenantId?: string
  ): CommunicationChannel[] {
    const channels = new Set<CommunicationChannel>();

    // Add default template channels
    const defaultChannels = Object.keys(
      defaultTemplates[type] || {}
    ) as CommunicationChannel[];
    defaultChannels.forEach((channel) => channels.add(channel));

    // Add tenant override channels
    if (tenantId) {
      const tenantTemplates = this.tenantOverrides.get(tenantId);
      const tenantChannels = Object.keys(
        tenantTemplates?.[type] || {}
      ) as CommunicationChannel[];
      tenantChannels.forEach((channel) => channels.add(channel));
    }

    return Array.from(channels);
  }

  /**
   * Validate template variables without rendering
   *
   * @param type - Notification template type
   * @param channel - Communication channel
   * @param data - Template variables to validate
   * @param tenantId - Optional tenant ID
   * @returns Validation result with missing variables
   */
  validateVariables<T extends NotificationTemplateType>(
    type: T,
    channel: CommunicationChannel,
    data: TemplateVariables[T],
    tenantId?: string
  ): { valid: boolean; missing: string[] } {
    const template = this.getTemplate(type, channel, tenantId);

    if (!template) {
      throw new Error(
        `Template not found for type "${type}" and channel "${channel}"`
      );
    }

    return this.renderer.validateVariables(
      template,
      data as Record<string, any>
    );
  }
}
