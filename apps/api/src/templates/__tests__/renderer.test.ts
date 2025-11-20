/**
 * TemplateRenderer Tests
 *
 * Tests for the template rendering engine including:
 * - Basic variable substitution
 * - Nested object property access
 * - HTML escaping
 * - Strict mode validation
 * - Variable extraction
 *
 * @format
 */

import { describe, it, expect } from 'vitest';
import { TemplateRenderer } from '../renderer';

describe('TemplateRenderer', () => {
  const renderer = new TemplateRenderer();

  describe('Basic variable substitution', () => {
    it('should replace simple variables', () => {
      const template = 'Hello {{name}}!';
      const data = { name: 'John' };
      const result = renderer.render(template, data);
      expect(result).toBe('Hello John!');
    });

    it('should replace multiple variables', () => {
      const template =
        '{{greeting}} {{name}}, your order {{orderId}} is ready!';
      const data = { greeting: 'Hello', name: 'Jane', orderId: '12345' };
      const result = renderer.render(template, data);
      expect(result).toBe('Hello Jane, your order 12345 is ready!');
    });

    it('should handle variables with whitespace', () => {
      const template = 'Hello {{ name }}!';
      const data = { name: 'John' };
      const result = renderer.render(template, data);
      expect(result).toBe('Hello John!');
    });

    it('should replace missing variables with empty string in non-strict mode', () => {
      const template = 'Hello {{name}}!';
      const data = {};
      const result = renderer.render(template, data);
      expect(result).toBe('Hello !');
    });
  });

  describe('Nested object property access', () => {
    it('should access nested properties with dot notation', () => {
      const template = 'Hello {{user.name}}!';
      const data = { user: { name: 'John' } };
      const result = renderer.render(template, data);
      expect(result).toBe('Hello John!');
    });

    it('should access deeply nested properties', () => {
      const template = '{{order.customer.address.city}}';
      const data = {
        order: {
          customer: {
            address: {
              city: 'New York',
            },
          },
        },
      };
      const result = renderer.render(template, data);
      expect(result).toBe('New York');
    });

    it('should handle missing nested properties gracefully', () => {
      const template = 'City: {{user.address.city}}';
      const data = { user: {} };
      const result = renderer.render(template, data);
      expect(result).toBe('City: ');
    });
  });

  describe('HTML escaping', () => {
    it('should escape HTML entities when escapeHtml is true', () => {
      const template = '<div>{{content}}</div>';
      const data = { content: '<script>alert("xss")</script>' };
      const result = renderer.render(template, data, { escapeHtml: true });
      expect(result).toBe(
        '<div>&lt;script&gt;alert(&quot;xss&quot;)&lt;&#x2F;script&gt;</div>'
      );
    });

    it('should not escape HTML when escapeHtml is false', () => {
      const template = '<div>{{content}}</div>';
      const data = { content: '<b>Bold</b>' };
      const result = renderer.render(template, data, { escapeHtml: false });
      expect(result).toBe('<div><b>Bold</b></div>');
    });

    it('should escape all dangerous characters', () => {
      const template = '{{text}}';
      const data = { text: '& < > " \' /' };
      const result = renderer.render(template, data, { escapeHtml: true });
      expect(result).toBe('&amp; &lt; &gt; &quot; &#39; &#x2F;');
    });
  });

  describe('Strict mode', () => {
    it('should throw error for missing variables in strict mode', () => {
      const template = 'Hello {{name}}!';
      const data = {};
      expect(() => {
        renderer.render(template, data, { strictMode: true });
      }).toThrow('Missing required template variables: name');
    });

    it('should throw error for multiple missing variables', () => {
      const template = 'Hello {{firstName}} {{lastName}}!';
      const data = {};
      expect(() => {
        renderer.render(template, data, { strictMode: true });
      }).toThrow('Missing required template variables: firstName, lastName');
    });

    it('should not throw error when all variables are present', () => {
      const template = 'Hello {{name}}!';
      const data = { name: 'John' };
      expect(() => {
        renderer.render(template, data, { strictMode: true });
      }).not.toThrow();
    });
  });

  describe('Default values', () => {
    it('should use default values for missing variables', () => {
      const template = 'Hello {{name}}!';
      const data = {};
      const result = renderer.render(template, data, {
        defaultValues: { name: 'Guest' },
      });
      expect(result).toBe('Hello Guest!');
    });

    it('should prefer actual data over default values', () => {
      const template = 'Hello {{name}}!';
      const data = { name: 'John' };
      const result = renderer.render(template, data, {
        defaultValues: { name: 'Guest' },
      });
      expect(result).toBe('Hello John!');
    });
  });

  describe('extractVariables', () => {
    it('should extract all variable names from template', () => {
      const template = 'Hello {{name}}, your order {{orderId}} is ready!';
      const variables = renderer.extractVariables(template);
      expect(variables).toEqual(['name', 'orderId']);
    });

    it('should extract nested variable names', () => {
      const template = '{{user.name}} lives in {{user.address.city}}';
      const variables = renderer.extractVariables(template);
      expect(variables).toEqual(['user.name', 'user.address.city']);
    });

    it('should return unique variable names', () => {
      const template = '{{name}} {{name}} {{name}}';
      const variables = renderer.extractVariables(template);
      expect(variables).toEqual(['name']);
    });

    it('should handle templates with no variables', () => {
      const template = 'Hello World!';
      const variables = renderer.extractVariables(template);
      expect(variables).toEqual([]);
    });
  });

  describe('validateVariables', () => {
    it('should validate that all variables are present', () => {
      const template = 'Hello {{name}}!';
      const data = { name: 'John' };
      const result = renderer.validateVariables(template, data);
      expect(result.valid).toBe(true);
      expect(result.missing).toEqual([]);
    });

    it('should identify missing variables', () => {
      const template = 'Hello {{firstName}} {{lastName}}!';
      const data = { firstName: 'John' };
      const result = renderer.validateVariables(template, data);
      expect(result.valid).toBe(false);
      expect(result.missing).toEqual(['lastName']);
    });

    it('should validate nested properties', () => {
      const template = '{{user.name}} - {{user.email}}';
      const data = { user: { name: 'John' } };
      const result = renderer.validateVariables(template, data);
      expect(result.valid).toBe(false);
      expect(result.missing).toEqual(['user.email']);
    });
  });

  describe('renderWithPartials', () => {
    it('should replace partials before rendering variables', () => {
      const template = '{{> header}}\nHello {{name}}!\n{{> footer}}';
      const data = { name: 'John' };
      const partials = {
        header: '<header>Welcome</header>',
        footer: '<footer>Goodbye</footer>',
      };
      const result = renderer.renderWithPartials(template, data, partials);
      expect(result).toBe(
        '<header>Welcome</header>\nHello John!\n<footer>Goodbye</footer>'
      );
    });

    it('should handle partials with variables', () => {
      const template = '{{> greeting}}';
      const data = { name: 'John' };
      const partials = {
        greeting: 'Hello {{name}}!',
      };
      const result = renderer.renderWithPartials(template, data, partials);
      expect(result).toBe('Hello John!');
    });
  });

  describe('Value formatting', () => {
    it('should convert numbers to strings', () => {
      const template = 'Order {{orderId}}';
      const data = { orderId: 12345 };
      const result = renderer.render(template, data);
      expect(result).toBe('Order 12345');
    });

    it('should convert booleans to strings', () => {
      const template = 'Active: {{isActive}}';
      const data = { isActive: true };
      const result = renderer.render(template, data);
      expect(result).toBe('Active: true');
    });

    it('should convert dates to ISO strings', () => {
      const template = 'Date: {{date}}';
      const date = new Date('2024-01-01T00:00:00.000Z');
      const data = { date };
      const result = renderer.render(template, data);
      expect(result).toBe('Date: 2024-01-01T00:00:00.000Z');
    });

    it('should convert objects to JSON', () => {
      const template = 'Data: {{data}}';
      const data = { data: { key: 'value' } };
      const result = renderer.render(template, data);
      expect(result).toBe('Data: {"key":"value"}');
    });
  });
});
