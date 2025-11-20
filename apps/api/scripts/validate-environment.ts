/** @format */

/**
 * Environment Validation Script
 *
 * This script validates that all required environment variables are properly configured
 * before starting the application. It checks for:
 * - Required variables
 * - Proper formatting
 * - Production-specific requirements
 * - Security best practices
 */

import { z } from 'zod';

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

function log(message: string, color: string = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function validateEnvironment(): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  log('\n🔍 Validating environment configuration...\n', colors.cyan);

  // Check NODE_ENV
  const nodeEnv = process.env.NODE_ENV;
  if (!nodeEnv) {
    warnings.push('NODE_ENV is not set, defaulting to production');
  } else if (!['development', 'production', 'test'].includes(nodeEnv)) {
    errors.push(
      `Invalid NODE_ENV: ${nodeEnv}. Must be development, production, or test`
    );
  }

  const isProduction = nodeEnv === 'production';

  // Required variables for all environments
  const requiredVars = [
    'DATABASE_URL',
    'BETTER_AUTH_SECRET',
    'BETTER_AUTH_URL',
  ];

  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      errors.push(`Missing required environment variable: ${varName}`);
    }
  }

  // Validate DATABASE_URL format
  if (process.env.DATABASE_URL) {
    try {
      const url = new URL(process.env.DATABASE_URL);
      if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
        errors.push('DATABASE_URL must be a PostgreSQL connection string');
      }
      if (!url.hostname || !url.pathname) {
        errors.push('DATABASE_URL is missing hostname or database name');
      }
    } catch (error) {
      errors.push('DATABASE_URL is not a valid URL');
    }
  }

  // Validate BETTER_AUTH_SECRET
  if (process.env.BETTER_AUTH_SECRET) {
    if (process.env.BETTER_AUTH_SECRET.length < 32) {
      warnings.push(
        'BETTER_AUTH_SECRET should be at least 32 characters for security'
      );
    }
    if (
      isProduction &&
      process.env.BETTER_AUTH_SECRET === 'your-secret-key-here'
    ) {
      errors.push(
        'BETTER_AUTH_SECRET must be changed from default value in production'
      );
    }
  }

  // Validate BETTER_AUTH_URL
  if (process.env.BETTER_AUTH_URL) {
    try {
      const url = new URL(process.env.BETTER_AUTH_URL);
      if (isProduction && url.protocol === 'http:') {
        warnings.push('BETTER_AUTH_URL should use HTTPS in production');
      }
    } catch (error) {
      errors.push('BETTER_AUTH_URL is not a valid URL');
    }
  }

  // Validate PORT
  if (process.env.PORT) {
    const port = parseInt(process.env.PORT, 10);
    if (isNaN(port) || port < 1 || port > 65535) {
      errors.push('PORT must be a valid port number (1-65535)');
    }
  }

  // Validate SOCKET_PORT
  if (process.env.SOCKET_PORT) {
    const port = parseInt(process.env.SOCKET_PORT, 10);
    if (isNaN(port) || port < 1 || port > 65535) {
      errors.push('SOCKET_PORT must be a valid port number (1-65535)');
    }
  }

  // Validate ALLOWED_ORIGINS
  if (process.env.ALLOWED_ORIGINS) {
    const origins = process.env.ALLOWED_ORIGINS.split(',');
    for (const origin of origins) {
      const trimmed = origin.trim();
      if (trimmed) {
        try {
          new URL(trimmed);
        } catch (error) {
          errors.push(`Invalid origin in ALLOWED_ORIGINS: ${trimmed}`);
        }
      }
    }
  } else {
    warnings.push('ALLOWED_ORIGINS is not set, CORS may not work correctly');
  }

  // Validate database pool settings
  const poolSettings = [
    { name: 'DB_POOL_MIN', min: 0, max: 100 },
    { name: 'DB_POOL_MAX', min: 1, max: 1000 },
    { name: 'DB_IDLE_TIMEOUT', min: 1000, max: 600000 },
    { name: 'DB_CONNECTION_TIMEOUT', min: 1000, max: 60000 },
    { name: 'DB_STATEMENT_TIMEOUT', min: 1000, max: 300000 },
    { name: 'DB_QUERY_TIMEOUT', min: 1000, max: 300000 },
    { name: 'DB_ACQUIRE_TIMEOUT', min: 1000, max: 300000 },
  ];

  for (const setting of poolSettings) {
    if (process.env[setting.name]) {
      const value = parseInt(process.env[setting.name], 10);
      if (isNaN(value) || value < setting.min || value > setting.max) {
        errors.push(
          `${setting.name} must be between ${setting.min} and ${setting.max}`
        );
      }
    }
  }

  // Production-specific checks
  if (isProduction) {
    log('📋 Running production-specific checks...\n', colors.blue);

    // Check for default/insecure values
    const insecureDefaults = [
      { var: 'BETTER_AUTH_SECRET', value: 'your-secret-key-here' },
      { var: 'DATABASE_URL', value: 'postgresql://user:password@localhost' },
    ];

    for (const check of insecureDefaults) {
      if (process.env[check.var]?.includes(check.value)) {
        errors.push(
          `${check.var} contains default/insecure value in production`
        );
      }
    }

    // Warn about missing optional but recommended variables
    const recommendedVars = [
      'DB_POOL_MIN',
      'DB_POOL_MAX',
      'DB_CONNECTION_TIMEOUT',
      'CLEANUP_INTERVAL_HOURS',
    ];

    for (const varName of recommendedVars) {
      if (!process.env[varName]) {
        warnings.push(
          `Recommended variable ${varName} is not set, using default value`
        );
      }
    }
  }

  // Check communication provider configuration
  const tenantIds = ['TENANT_1', 'TENANT_2'];
  for (const tenantId of tenantIds) {
    const hasAnyConfig = [
      `${tenantId}_ID`,
      `${tenantId}_DOMAIN`,
      `${tenantId}_EMAIL_PROVIDER`,
      `${tenantId}_EMAIL_API_KEY`,
    ].some((varName) => process.env[varName]);

    if (hasAnyConfig) {
      // If any tenant config exists, check for required fields
      if (!process.env[`${tenantId}_ID`]) {
        warnings.push(
          `${tenantId}_ID is not set but other ${tenantId} config exists`
        );
      }
      if (!process.env[`${tenantId}_DOMAIN`]) {
        warnings.push(
          `${tenantId}_DOMAIN is not set but other ${tenantId} config exists`
        );
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

function printResults(result: ValidationResult) {
  if (result.warnings.length > 0) {
    log('\n⚠️  Warnings:', colors.yellow);
    result.warnings.forEach((warning) => {
      log(`   • ${warning}`, colors.yellow);
    });
  }

  if (result.errors.length > 0) {
    log('\n❌ Errors:', colors.red);
    result.errors.forEach((error) => {
      log(`   • ${error}`, colors.red);
    });
    log(
      '\n💡 Tip: Check your .env file and compare with .env.example\n',
      colors.cyan
    );
  }

  if (result.valid) {
    log('\n✅ Environment validation passed!\n', colors.green);
  } else {
    log('\n❌ Environment validation failed!\n', colors.red);
  }
}

// Run validation
const result = validateEnvironment();
printResults(result);

// Exit with appropriate code
process.exit(result.valid ? 0 : 1);
