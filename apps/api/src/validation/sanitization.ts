/** @format */

import DOMPurify from 'isomorphic-dompurify';

/**
 * Input sanitization utilities for XSS and injection prevention
 */
export class InputSanitizer {
  /**
   * Sanitize string input by removing HTML tags and dangerous characters
   */
  static sanitizeString(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    // Remove HTML tags and dangerous characters
    let sanitized = DOMPurify.sanitize(input, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
    });

    // Additional sanitization for common injection patterns
    sanitized = sanitized
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // Remove script tags
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+\s*=/gi, '') // Remove event handlers
      .replace(/data:/gi, '') // Remove data: protocol
      .replace(/vbscript:/gi, '') // Remove vbscript: protocol
      .trim();

    return sanitized;
  }

  /**
   * Sanitize email input
   */
  static sanitizeEmail(email: string): string {
    if (typeof email !== 'string') {
      return '';
    }

    // Basic email sanitization - remove dangerous characters but keep valid email format
    return email
      .toLowerCase()
      .trim()
      .replace(/[<>'"]/g, '') // Remove dangerous characters
      .replace(/\s/g, ''); // Remove whitespace
  }

  /**
   * Sanitize phone number input
   */
  static sanitizePhone(phone: string): string {
    if (typeof phone !== 'string') {
      return '';
    }

    // Keep only digits, spaces, hyphens, parentheses, and plus sign
    return phone
      .trim()
      .replace(/[^+\d\s\-\(\)]/g, '')
      .replace(/\s+/g, ' '); // Normalize whitespace
  }

  /**
   * Remove HTML tags while preserving content
   */
  static removeHtmlTags(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    return DOMPurify.sanitize(input, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
    }).trim();
  }

  /**
   * Escape special characters for safe database queries
   */
  static escapeSpecialCharacters(input: string): string {
    if (typeof input !== 'string') {
      return '';
    }

    return input
      .replace(/\\/g, '\\\\') // Escape backslashes
      .replace(/'/g, "\\'") // Escape single quotes
      .replace(/"/g, '\\"') // Escape double quotes
      .replace(/\x00/g, '\\0') // Escape null bytes
      .replace(/\n/g, '\\n') // Escape newlines
      .replace(/\r/g, '\\r') // Escape carriage returns
      .replace(/\x1a/g, '\\Z'); // Escape ctrl+Z
  }

  /**
   * Sanitize tracking number - allow only alphanumeric, hyphens, and underscores
   */
  static sanitizeTrackingNumber(trackingNumber: string): string {
    if (typeof trackingNumber !== 'string') {
      return '';
    }

    return trackingNumber
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9\-_]/g, '');
  }

  /**
   * Sanitize search query - remove dangerous patterns but keep search functionality
   */
  static sanitizeSearchQuery(query: string): string {
    if (typeof query !== 'string') {
      return '';
    }

    return query
      .trim()
      .replace(/[<>'"]/g, '') // Remove dangerous characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .substring(0, 100); // Limit length
  }

  /**
   * Sanitize notes/comments - allow basic formatting but remove dangerous content
   */
  static sanitizeNotes(notes: string): string {
    if (typeof notes !== 'string') {
      return '';
    }

    // Allow basic text formatting but remove dangerous content
    return DOMPurify.sanitize(notes, {
      ALLOWED_TAGS: [], // No HTML tags allowed in notes
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
    }).trim();
  }

  /**
   * Sanitize URL input
   */
  static sanitizeUrl(url: string): string {
    if (typeof url !== 'string') {
      return '';
    }

    // Remove dangerous protocols and characters
    let sanitized = url
      .trim()
      .toLowerCase()
      .replace(/javascript:/gi, '')
      .replace(/vbscript:/gi, '')
      .replace(/data:/gi, '')
      .replace(/[<>'"]/g, '');

    // Ensure it starts with http:// or https://
    if (sanitized && !sanitized.match(/^https?:\/\//)) {
      sanitized = 'https://' + sanitized;
    }

    return sanitized;
  }

  /**
   * Sanitize object recursively - applies appropriate sanitization to all string values
   */
  static sanitizeObject<T extends Record<string, any>>(
    obj: T,
    options: {
      sanitizeStrings?: boolean;
      sanitizeEmails?: boolean;
      sanitizePhones?: boolean;
    } = {}
  ): T {
    const {
      sanitizeStrings = true,
      sanitizeEmails = false,
      sanitizePhones = false,
    } = options;

    if (!obj || typeof obj !== 'object') {
      return obj;
    }

    const sanitized = { ...obj } as any;

    for (const [key, value] of Object.entries(sanitized)) {
      if (typeof value === 'string') {
        if (
          sanitizeEmails &&
          (key.toLowerCase().includes('email') ||
            key.toLowerCase().includes('mail'))
        ) {
          sanitized[key] = this.sanitizeEmail(value);
        } else if (
          sanitizePhones &&
          (key.toLowerCase().includes('phone') ||
            key.toLowerCase().includes('mobile'))
        ) {
          sanitized[key] = this.sanitizePhone(value);
        } else if (key.toLowerCase().includes('tracking')) {
          sanitized[key] = this.sanitizeTrackingNumber(value);
        } else if (
          key.toLowerCase().includes('search') ||
          key.toLowerCase().includes('query')
        ) {
          sanitized[key] = this.sanitizeSearchQuery(value);
        } else if (
          key.toLowerCase().includes('note') ||
          key.toLowerCase().includes('comment')
        ) {
          sanitized[key] = this.sanitizeNotes(value);
        } else if (
          key.toLowerCase().includes('url') ||
          key.toLowerCase().includes('link')
        ) {
          sanitized[key] = this.sanitizeUrl(value);
        } else if (sanitizeStrings) {
          sanitized[key] = this.sanitizeString(value);
        }
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeObject(value, options);
      }
    }

    return sanitized as T;
  }

  /**
   * Validate and sanitize file upload names
   */
  static sanitizeFileName(fileName: string): string {
    if (typeof fileName !== 'string') {
      return '';
    }

    return fileName
      .trim()
      .replace(/[^a-zA-Z0-9\-_\.]/g, '') // Allow only safe characters
      .replace(/\.{2,}/g, '.') // Prevent directory traversal
      .substring(0, 255); // Limit length
  }

  /**
   * Sanitize SQL LIKE patterns to prevent injection
   */
  static sanitizeLikePattern(pattern: string): string {
    if (typeof pattern !== 'string') {
      return '';
    }

    return pattern
      .replace(/[%_\\]/g, '\\$&') // Escape LIKE wildcards
      .trim();
  }

  /**
   * Comprehensive sanitization for API input
   */
  static sanitizeApiInput<T extends Record<string, any>>(input: T): T {
    return this.sanitizeObject(input, {
      sanitizeStrings: true,
      sanitizeEmails: true,
      sanitizePhones: true,
    });
  }
}

/**
 * Middleware helper for sanitizing request bodies
 */
export function sanitizeRequestBody<T extends Record<string, any>>(body: T): T {
  return InputSanitizer.sanitizeApiInput(body);
}

/**
 * Middleware helper for sanitizing query parameters
 */
export function sanitizeQueryParams<T extends Record<string, any>>(
  query: T
): T {
  return InputSanitizer.sanitizeObject(query, {
    sanitizeStrings: true,
    sanitizeEmails: false,
    sanitizePhones: false,
  });
}
