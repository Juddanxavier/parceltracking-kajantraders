/** @format */

import { env, isProduction } from '../config/environment';

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

// Enhanced log context interface
export interface LogContext {
  correlationId?: string;
  userId?: string;
  tenantId?: string;
  endpoint?: string;
  method?: string;
  duration?: number;
  statusCode?: number;
  [key: string]: any;
}

// Structured log entry interface
export interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  context?: LogContext;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  meta?: any;
}

class Logger {
  private level: LogLevel;

  constructor() {
    this.level = isProduction ? LogLevel.WARN : LogLevel.DEBUG;
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.level;
  }

  private createLogEntry(
    level: string,
    message: string,
    context?: LogContext,
    error?: Error | any,
    meta?: any
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (context) {
      entry.context = context;
    }

    if (error) {
      if (error instanceof Error) {
        entry.error = {
          name: error.name,
          message: error.message,
          stack: error.stack,
        };
      } else {
        entry.meta = { ...entry.meta, error };
      }
    }

    if (meta) {
      entry.meta = { ...entry.meta, ...meta };
    }

    return entry;
  }

  private formatMessage(entry: LogEntry): string {
    if (isProduction) {
      // Structured JSON logging for production
      return JSON.stringify(entry);
    } else {
      // Human-readable format for development
      const contextStr = entry.context?.correlationId
        ? ` [${entry.context.correlationId}]`
        : '';
      const metaStr = entry.meta ? ` ${JSON.stringify(entry.meta)}` : '';
      const errorStr = entry.error ? ` Error: ${entry.error.message}` : '';

      return `[${entry.timestamp}] ${entry.level}${contextStr}: ${entry.message}${errorStr}${metaStr}`;
    }
  }

  error(message: string, error?: Error | any, context?: LogContext): void {
    if (this.shouldLog(LogLevel.ERROR)) {
      const entry = this.createLogEntry('ERROR', message, context, error);
      console.error(this.formatMessage(entry));
    }
  }

  warn(message: string, meta?: any, context?: LogContext): void {
    if (this.shouldLog(LogLevel.WARN)) {
      const entry = this.createLogEntry(
        'WARN',
        message,
        context,
        undefined,
        meta
      );
      console.warn(this.formatMessage(entry));
    }
  }

  info(message: string, meta?: any, context?: LogContext): void {
    if (this.shouldLog(LogLevel.INFO)) {
      const entry = this.createLogEntry(
        'INFO',
        message,
        context,
        undefined,
        meta
      );
      console.info(this.formatMessage(entry));
    }
  }

  debug(message: string, meta?: any, context?: LogContext): void {
    if (this.shouldLog(LogLevel.DEBUG)) {
      const entry = this.createLogEntry(
        'DEBUG',
        message,
        context,
        undefined,
        meta
      );
      console.debug(this.formatMessage(entry));
    }
  }

  // Convenience method for logging with correlation ID
  withCorrelationId(correlationId: string) {
    return {
      error: (
        message: string,
        error?: Error | any,
        context?: Omit<LogContext, 'correlationId'>
      ) => this.error(message, error, { ...context, correlationId }),

      warn: (
        message: string,
        meta?: any,
        context?: Omit<LogContext, 'correlationId'>
      ) => this.warn(message, meta, { ...context, correlationId }),

      info: (
        message: string,
        meta?: any,
        context?: Omit<LogContext, 'correlationId'>
      ) => this.info(message, meta, { ...context, correlationId }),

      debug: (
        message: string,
        meta?: any,
        context?: Omit<LogContext, 'correlationId'>
      ) => this.debug(message, meta, { ...context, correlationId }),
    };
  }

  // Method for logging API requests
  logRequest(
    context: LogContext & {
      endpoint: string;
      method: string;
      statusCode: number;
      duration: number;
    }
  ): void {
    const { endpoint, method, statusCode, duration, ...rest } = context;
    const message = `${method} ${endpoint} - ${statusCode} (${duration}ms)`;

    if (statusCode >= 500) {
      this.error(message, undefined, rest);
    } else if (statusCode >= 400) {
      this.warn(message, undefined, rest);
    } else {
      this.info(message, undefined, rest);
    }
  }

  // Method for logging database operations
  logDatabase(
    operation: string,
    duration: number,
    success: boolean,
    context?: LogContext
  ): void {
    const message = `Database ${operation} ${success ? 'completed' : 'failed'} (${duration}ms)`;

    if (success) {
      this.debug(message, undefined, context);
    } else {
      this.error(message, undefined, context);
    }
  }
}

export const logger = new Logger();
