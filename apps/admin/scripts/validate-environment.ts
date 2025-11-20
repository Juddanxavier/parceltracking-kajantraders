/** @format */

/**
 * Admin App Environment Validation Script
 *
 * This script validates that all required environment variables are properly configured
 * for the Next.js admin application before building or starting.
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

  log('\n🔍 Validating admin app environment configuration...\n', colors.cyan);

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
  const requiredVars = ['BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'];

  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      errors.push(`Missing required environment variable: ${varName}`);
    }
  }

  // Recommended public variables
  const recommendedPublicVars = [
    'NEXT_PUBLIC_API_URL',
    'NEXT_PUBLIC_SOCKET_URL',
  ];

  for (const varName of recommendedPublicVars) {
    if (!process.env[varName]) {
      warnings.push(`${varName} is not set, using default value`);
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

  // Validate NEXT_PUBLIC_API_URL
  if (process.env.NEXT_PUBLIC_API_URL) {
    try {
      const url = new URL(process.env.NEXT_PUBLIC_API_URL);
      if (
        isProduction &&
        url.protocol === 'http:' &&
        !url.hostname.includes('localhost')
      ) {
        warnings.push('NEXT_PUBLIC_API_URL should use HTTPS in production');
      }
    } catch (error) {
      errors.push('NEXT_PUBLIC_API_URL is not a valid URL');
    }
  }

  // Validate NEXT_PUBLIC_SOCKET_URL
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    try {
      const url = new URL(process.env.NEXT_PUBLIC_SOCKET_URL);
      if (
        isProduction &&
        url.protocol === 'http:' &&
        !url.hostname.includes('localhost')
      ) {
        warnings.push(
          'NEXT_PUBLIC_SOCKET_URL should use HTTPS (wss://) in production'
        );
      }
    } catch (error) {
      errors.push('NEXT_PUBLIC_SOCKET_URL is not a valid URL');
    }
  }

  // Production-specific checks
  if (isProduction) {
    log('📋 Running production-specific checks...\n', colors.blue);

    // Check for default/insecure values
    if (process.env.BETTER_AUTH_SECRET?.includes('your-secret-key-here')) {
      errors.push('BETTER_AUTH_SECRET contains default value in production');
    }

    // Check that API URLs are not localhost in production
    if (process.env.NEXT_PUBLIC_API_URL?.includes('localhost')) {
      warnings.push(
        'NEXT_PUBLIC_API_URL points to localhost in production environment'
      );
    }

    if (process.env.NEXT_PUBLIC_SOCKET_URL?.includes('localhost')) {
      warnings.push(
        'NEXT_PUBLIC_SOCKET_URL points to localhost in production environment'
      );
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
