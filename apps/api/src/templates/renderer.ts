/**
 * TemplateRenderer - Handles variable substitution in notification templates
 *
 * Supports:
 * - Basic variable substitution: {{variableName}}
 * - Nested object properties: {{object.property}}
 * - HTML escaping for security
 * - Strict mode for missing variable validation
 *
 * @format
 */

export interface RenderOptions {
  /**
   * Whether to escape HTML entities in variable values
   * @default true for HTML templates, false for text templates
   */
  escapeHtml?: boolean;

  /**
   * Throw error on missing variables instead of replacing with empty string
   * @default false
   */
  strictMode?: boolean;

  /**
   * Default values to use for missing variables
   */
  defaultValues?: Record<string, any>;
}

export interface ValidationResult {
  valid: boolean;
  missing: string[];
}

export class TemplateRenderer {
  /**
   * Regular expression to match template variables: {{variableName}} or {{object.property}}
   */
  private static readonly VARIABLE_REGEX = /\{\{([^}]+)\}\}/g;

  /**
   * Render a template with provided data
   *
   * @param template - Template string with {{variable}} placeholders
   * @param data - Data object containing variable values
   * @param options - Rendering options
   * @returns Rendered template string
   * @throws Error if strictMode is true and required variables are missing
   */
  render<T extends Record<string, any>>(
    template: string,
    data: T,
    options: RenderOptions = {}
  ): string {
    const {
      escapeHtml = false,
      strictMode = false,
      defaultValues = {},
    } = options;

    // Validate variables if in strict mode
    if (strictMode) {
      const validation = this.validateVariables(template, data);
      if (!validation.valid) {
        throw new Error(
          `Missing required template variables: ${validation.missing.join(', ')}`
        );
      }
    }

    // Replace all variables in the template
    return template.replace(
      TemplateRenderer.VARIABLE_REGEX,
      (match, variablePath) => {
        // Trim whitespace from variable name
        const trimmedPath = variablePath.trim();

        // Get the value from data using nested property access
        const value = this.getNestedValue(data, trimmedPath);

        // Handle missing values
        if (value === undefined || value === null) {
          // Check default values
          if (trimmedPath in defaultValues) {
            return this.formatValue(defaultValues[trimmedPath], escapeHtml);
          }

          // Return empty string for missing values (non-strict mode)
          return '';
        }

        // Format and return the value
        return this.formatValue(value, escapeHtml);
      }
    );
  }

  /**
   * Validate that all required variables are present in data
   *
   * @param template - Template string to validate
   * @param data - Data object to check against
   * @returns Validation result with missing variable names
   */
  validateVariables(
    template: string,
    data: Record<string, any>
  ): ValidationResult {
    const variables = this.extractVariables(template);
    const missing: string[] = [];

    for (const variable of variables) {
      const value = this.getNestedValue(data, variable);
      if (value === undefined || value === null) {
        missing.push(variable);
      }
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  }

  /**
   * Extract all variable names from a template
   *
   * @param template - Template string to parse
   * @returns Array of unique variable names
   */
  extractVariables(template: string): string[] {
    const variables = new Set<string>();
    let match;

    // Reset regex state
    const regex = new RegExp(TemplateRenderer.VARIABLE_REGEX);

    while ((match = regex.exec(template)) !== null) {
      const variableName = match[1].trim();
      variables.add(variableName);
    }

    return Array.from(variables);
  }

  /**
   * Render with partials support (for shared components)
   *
   * @param template - Main template string
   * @param data - Data object containing variable values
   * @param partials - Map of partial names to their template content
   * @param options - Rendering options
   * @returns Rendered template string
   */
  renderWithPartials(
    template: string,
    data: Record<string, any>,
    partials: Record<string, string>,
    options: RenderOptions = {}
  ): string {
    // First, replace partials ({{> partialName}})
    const partialRegex = /\{\{>\s*([^}]+)\}\}/g;
    let templateWithPartials = template.replace(
      partialRegex,
      (match, partialName) => {
        const trimmedName = partialName.trim();
        return partials[trimmedName] || match;
      }
    );

    // Then render variables
    return this.render(templateWithPartials, data, options);
  }

  /**
   * Get nested property value from an object using dot notation
   *
   * @param obj - Object to traverse
   * @param path - Dot-separated property path (e.g., "user.name")
   * @returns Property value or undefined if not found
   */
  private getNestedValue(obj: any, path: string): any {
    // Handle simple property access
    if (!path.includes('.')) {
      return obj[path];
    }

    // Handle nested property access
    const parts = path.split('.');
    let current = obj;

    for (const part of parts) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = current[part];
    }

    return current;
  }

  /**
   * Format a value for output, optionally escaping HTML
   *
   * @param value - Value to format
   * @param escapeHtml - Whether to escape HTML entities
   * @returns Formatted string value
   */
  private formatValue(value: any, escapeHtml: boolean): string {
    // Convert value to string
    let stringValue: string;

    if (typeof value === 'string') {
      stringValue = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      stringValue = String(value);
    } else if (value instanceof Date) {
      stringValue = value.toISOString();
    } else if (typeof value === 'object') {
      // For objects/arrays, use JSON representation
      stringValue = JSON.stringify(value);
    } else {
      stringValue = String(value);
    }

    // Escape HTML if requested
    if (escapeHtml) {
      return this.escapeHtml(stringValue);
    }

    return stringValue;
  }

  /**
   * Escape HTML entities for security
   *
   * @param text - Text to escape
   * @returns HTML-escaped text
   */
  private escapeHtml(text: string): string {
    const htmlEntities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
      '/': '&#x2F;',
    };

    return text.replace(/[&<>"'/]/g, (char) => htmlEntities[char] || char);
  }
}
