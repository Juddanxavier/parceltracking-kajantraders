# Design Document

## Overview

A simple, type-safe template system for notification messages. Templates are defined as TypeScript objects in code, making them easy to manage and version. The system supports variable substitution and tenant-specific overrides.

## Architecture

```
┌─────────────────────────────────────┐
│   Application Services              │
│   (CommunicationsService, etc.)     │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│      TemplateService                │
│  - render(type, channel, data)      │
│  - getTenantTemplate()              │
└──────────────┬──────────────────────┘
               │
               ├──────────────┬────────────────┐
               ▼              ▼                ▼
       ┌──────────┐   ┌──────────┐   ┌──────────────┐
       │Templates │   │ Renderer │   │TenantOverrides│
       │(default) │   │          │   │   (Map)       │
       └──────────┘   └──────────┘   └──────────────┘
```

## Components and Interfaces

### 1. Template Types

**Location:** `apps/api/src/templates/types.ts`

```typescript
export type NotificationTemplateType =
  | 'shipment-status-update'
  | 'delivery-confirmation';

export type CommunicationChannel = 'email' | 'sms' | 'notification';

export interface ShipmentStatusUpdateVariables {
  customerName: string;
  trackingNumber: string;
  status: string;
  trackingUrl: string;
}

export interface DeliveryConfirmationVariables {
  customerName: string;
  trackingNumber: string;
  deliveryTime: string;
}

export interface TemplateVariables {
  'shipment-status-update': ShipmentStatusUpdateVariables;
  'delivery-confirmation': DeliveryConfirmationVariables;
}
```

### 2. Template Renderer

**Location:** `apps/api/src/templates/renderer.ts`

Simple renderer that replaces {{variable}} with values.

```typescript
export class TemplateRenderer {
  render(template: string, data: Record<string, any>): string {
    return template.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
      const value = this.getValue(data, key.trim());
      return value ?? '';
    });
  }
  
  private getValue(obj: any, path: string): any {
    return path.split('.').reduce((curr, key) => curr?.[key], obj);
  }
}
```

### 3. Default Templates

**Location:** `apps/api/src/templates/defaults.ts`

```typescript
export const defaultTemplates = {
  'shipment-status-update': {
    email: `Hello {{customerName}},

Your shipment {{trackingNumber}} status has been updated to: {{status}}

Track your shipment: {{trackingUrl}}`,
    
    sms: `Shipment {{trackingNumber}} status: {{status}}. Track: {{trackingUrl}}`,
    
    notification: `Shipment {{trackingNumber}} status changed to {{status}}`
  },
  
  'delivery-confirmation': {
    email: `Hello {{customerName}},

Your shipment {{trackingNumber}} was delivered at {{deliveryTime}}.`,
    
    sms: `Shipment {{trackingNumber}} delivered at {{deliveryTime}}`,
    
    notification: `Shipment {{trackingNumber}} delivered`
  }
};
```

### 4. Template Service

**Location:** `apps/api/src/templates/service.ts`

```typescript
export class TemplateService {
  private renderer = new TemplateRenderer();
  private tenantOverrides = new Map<string, any>();
  
  // Register tenant-specific templates
  setTenantTemplates(tenantId: string, templates: any) {
    this.tenantOverrides.set(tenantId, templates);
  }
  
  // Render a template
  render<T extends NotificationTemplateType>(
    type: T,
    channel: CommunicationChannel,
    data: TemplateVariables[T],
    tenantId?: string
  ): string {
    const template = this.getTemplate(type, channel, tenantId);
    return this.renderer.render(template, data);
  }
  
  private getTemplate(
    type: NotificationTemplateType,
    channel: CommunicationChannel,
    tenantId?: string
  ): string {
    // Check tenant override first
    if (tenantId) {
      const tenantTemplates = this.tenantOverrides.get(tenantId);
      if (tenantTemplates?.[type]?.[channel]) {
        return tenantTemplates[type][channel];
      }
    }
    
    // Fall back to default
    return defaultTemplates[type][channel];
  }
}
```

## Integration

### Usage Example

```typescript
const templateService = new TemplateService();

// Render default template
const message = templateService.render(
  'shipment-status-update',
  'email',
  {
    customerName: 'John Doe',
    trackingNumber: 'TRK123',
    status: 'In Transit',
    trackingUrl: 'https://example.com/track/TRK123'
  }
);

// Render with tenant override
const customMessage = templateService.render(
  'shipment-status-update',
  'email',
  data,
  'tenant-123'
);
```

### Setting Tenant Overrides

```typescript
// Set custom templates for a tenant
templateService.setTenantTemplates('tenant-123', {
  'shipment-status-update': {
    email: `Hi {{customerName}}! Your package {{trackingNumber}} is {{status}}!`
  }
});
```

## Testing Strategy

1. **Unit Tests for Renderer**
   - Test variable substitution
   - Test nested properties
   - Test missing variables

2. **Unit Tests for TemplateService**
   - Test default template rendering
   - Test tenant override resolution
   - Test fallback behavior

3. **Integration Tests**
   - Test with CommunicationsService
   - Test multi-tenant scenarios
