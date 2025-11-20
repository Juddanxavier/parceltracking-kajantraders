# Template Content Directory

This directory contains all notification template files organized by notification type and communication channel.

## Directory Structure

```
content/
├── shipment-status-update/
│   ├── email.html          # HTML email template
│   ├── email.txt           # Plain text email template
│   ├── sms.txt             # SMS template
│   ├── whatsapp.txt        # WhatsApp template
│   ├── notification.txt    # In-app notification template
│   └── sample-data.ts      # Sample data for testing
├── delivery-confirmation/
│   └── ...
├── welcome-message/
│   └── ...
├── password-reset/
│   └── ...
├── shipment-created/
│   └── ...
├── shipment-exception/
│   └── ...
├── tenants/
│   └── {tenantId}/
│       └── shipment-status-update/
│           └── email.html  # Tenant-specific override
└── _shared/
    ├── email-header.html   # Shared email header
    ├── email-footer.html   # Shared email footer
    └── styles.css          # Email styling
```

## Template Syntax

Templates use double curly braces for variable substitution:

- `{{variableName}}` - Simple variable
- `{{object.property}}` - Nested property access
- `{{> partial-name}}` - Include shared partial

## Creating New Templates

1. Create a new directory under `content/` with the notification type name
2. Add template files for each communication channel
3. Create `sample-data.ts` with example variables
4. Update `types.ts` with the new template type and variable interface
5. Add Zod schema for runtime validation

## Tenant Overrides

To create tenant-specific templates:

1. Create directory: `content/tenants/{tenantId}/{notification-type}/`
2. Add template files (only override what you need)
3. The system will automatically use tenant templates when available
4. Falls back to default templates if tenant version doesn't exist
