/** @format */

import { logger, LogContext } from './logger';
import { ErrorFactories } from '../middleware/error-handler';

// Database configuration interface
export interface DatabaseRetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitterMax: number;
  retryableErrors: string[];
}

// Default retry configuration
export const DEFAULT_RETRY_CONFIG: DatabaseRetryConfig = {
  maxRetries: 3,
  initialDelay: 100, // 100ms
  maxDelay: 5000, // 5 seconds
  backoffMultiplier: 2,
  jitterMax: 100, // Random jitter up to 100ms
  retryableErrors: [
    'ECONNRESET',
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ENOTFOUND',
    'connection terminated',
    'server closed the connection',
    'Connection terminated',
    'Client has encountered a connection error',
    'Connection lost',
    'connection timeout',
    'query timeout',
    'server shutdown',
  ],
};

// Database error handler class
export class DatabaseErrorHandler {
  private static config: DatabaseRetryConfig = DEFAULT_RETRY_CONFIG;

  static configure(config: Partial<DatabaseRetryConfig>): void {
    this.config = { ...DEFAULT_RETRY_CONFIG, ...config };
  }

  static isRetryableError(error: Error): boolean {
    const errorMessage = error.message.toLowerCase();
    const errorCode = (error as any).code;

    // Check error codes
    if (errorCode && this.config.retryableErrors.includes(errorCode)) {
      return true;
    }

    // Check error messages
    return this.config.retryableErrors.some((retryableError) =>
      errorMessage.includes(retryableError.toLowerCase())
    );
  }

  static calculateBackoff(attempt: number, jitter: boolean = true): number {
    const delay = Math.min(
      this.config.initialDelay *
        Math.pow(this.config.backoffMultiplier, attempt),
      this.config.maxDelay
    );

    if (jitter) {
      const jitterAmount = Math.random() * this.config.jitterMax;
      return delay + jitterAmount;
    }

    return delay;
  }

  static async executeWithRetry<T>(
    operation: () => Promise<T>,
    context?: LogContext,
    customConfig?: Partial<DatabaseRetryConfig>
  ): Promise<T> {
    const config = customConfig
      ? { ...this.config, ...customConfig }
      : this.config;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      try {
        const startTime = Date.now();
        const result = await operation();
        const duration = Date.now() - startTime;

        // Log successful operation
        if (attempt > 0) {
          logger.info(
            `Database operation succeeded after ${attempt} retries`,
            { duration, attempt },
            context
          );
        } else {
          logger.debug(
            'Database operation completed successfully',
            { duration },
            context
          );
        }

        return result;
      } catch (error) {
        lastError = error as Error;
        const duration = Date.now() - (Date.now() - 1000); // Approximate duration

        // Log the error
        logger.warn(
          `Database operation failed (attempt ${attempt + 1}/${config.maxRetries + 1})`,
          {
            error: lastError.message,
            attempt: attempt + 1,
            maxRetries: config.maxRetries + 1,
            duration,
          },
          context
        );

        // Check if we should retry
        if (attempt >= config.maxRetries || !this.isRetryableError(lastError)) {
          break;
        }

        // Calculate delay and wait
        const delay = this.calculateBackoff(attempt);
        logger.debug(
          `Retrying database operation in ${delay}ms`,
          { delay, attempt: attempt + 1 },
          context
        );

        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    // All retries exhausted or non-retryable error
    if (!lastError) {
      lastError = new Error('Unknown database error');
    }

    logger.error('Database operation failed after all retries', lastError, {
      ...context,
      maxRetries: config.maxRetries,
      isRetryable: this.isRetryableError(lastError),
    });

    throw ErrorFactories.database(
      `Database operation failed: ${lastError.message}`,
      {
        originalError: lastError.message,
        attempts: config.maxRetries + 1,
        isRetryable: this.isRetryableError(lastError),
      },
      context
    );
  }

  // Convenience method for database queries
  static async query<T>(
    queryFn: () => Promise<T>,
    queryName: string,
    context?: LogContext
  ): Promise<T> {
    const queryContext = {
      ...context,
      operation: `query:${queryName}`,
    };

    return this.executeWithRetry(queryFn, queryContext);
  }

  // Convenience method for database transactions
  static async transaction<T>(
    transactionFn: () => Promise<T>,
    context?: LogContext
  ): Promise<T> {
    const transactionContext = {
      ...context,
      operation: 'transaction',
    };

    // Transactions typically shouldn't be retried as they may have side effects
    // But we can still use retry logic for connection issues
    return this.executeWithRetry(transactionFn, transactionContext, {
      maxRetries: 1, // Limit retries for transactions
    });
  }

  // Method to test database connectivity with retries
  static async testConnection(
    testFn: () => Promise<void>,
    context?: LogContext
  ): Promise<boolean> {
    try {
      await this.executeWithRetry(testFn, {
        ...context,
        operation: 'connection-test',
      });
      return true;
    } catch (error) {
      logger.error('Database connection test failed', error, context);
      return false;
    }
  }
}

// Wrapper function for database operations
export async function withDatabaseRetry<T>(
  operation: () => Promise<T>,
  context?: LogContext
): Promise<T> {
  return DatabaseErrorHandler.executeWithRetry(operation, context);
}

// Decorator for database methods (if using classes)
export function DatabaseRetry(config?: Partial<DatabaseRetryConfig>) {
  return function (
    target: any,
    propertyName: string,
    descriptor: PropertyDescriptor
  ) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const context: LogContext = {
        method: `${target.constructor.name}.${propertyName}`,
      };

      return DatabaseErrorHandler.executeWithRetry(
        () => method.apply(this, args),
        context,
        config
      );
    };

    return descriptor;
  };
}
