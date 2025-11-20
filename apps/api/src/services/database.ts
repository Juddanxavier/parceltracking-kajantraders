/** @format */

import { db } from '../db/client';
import {
  DatabaseErrorHandler,
  withDatabaseRetry,
} from '../utils/database-retry';
import { logger, LogContext } from '../utils/logger';
import { sql } from 'drizzle-orm';

// Enhanced database service with retry logic and logging
export class DatabaseService {
  // Configure retry settings
  static configure(config: any) {
    DatabaseErrorHandler.configure(config);
  }

  // Execute a query with retry logic
  static async query<T>(
    queryFn: () => Promise<T>,
    queryName: string,
    context?: LogContext
  ): Promise<T> {
    return DatabaseErrorHandler.query(queryFn, queryName, context);
  }

  // Execute a transaction with retry logic
  static async transaction<T>(
    transactionFn: () => Promise<T>,
    context?: LogContext
  ): Promise<T> {
    return DatabaseErrorHandler.transaction(transactionFn, context);
  }

  // Test database connection
  static async testConnection(context?: LogContext): Promise<boolean> {
    return DatabaseErrorHandler.testConnection(async () => {
      await db.execute(sql`SELECT 1`);
    }, context);
  }

  // Get database statistics
  static async getStats(context?: LogContext) {
    return this.query(
      async () => {
        const connectionStatsResult = await db.execute(sql`
          SELECT 
            count(*) as total_connections,
            count(*) FILTER (WHERE state = 'active') as active_connections,
            count(*) FILTER (WHERE state = 'idle') as idle_connections
          FROM pg_stat_activity 
          WHERE datname = current_database()
        `);

        const dbSizeResult = await db.execute(sql`
          SELECT pg_size_pretty(pg_database_size(current_database())) as size
        `);

        const connectionStats = connectionStatsResult.rows[0];
        const dbSize = dbSizeResult.rows[0];

        return {
          connections: connectionStats,
          size: dbSize,
          timestamp: new Date().toISOString(),
        };
      },
      'get-database-stats',
      context
    );
  }

  // Execute raw SQL with retry
  static async executeRaw(
    query: string,
    params?: any[],
    context?: LogContext
  ): Promise<any> {
    return this.query(
      () => {
        if (params && params.length > 0) {
          return db.execute(sql`${sql.raw(query)}` as any);
        } else {
          return db.execute(sql`${sql.raw(query)}` as any);
        }
      },
      'raw-query',
      context
    );
  }

  // Batch operations with retry
  static async batch<T>(
    operations: (() => Promise<T>)[],
    context?: LogContext
  ): Promise<T[]> {
    return this.transaction(
      async () => {
        const results: T[] = [];
        for (const operation of operations) {
          const result = await operation();
          results.push(result);
        }
        return results;
      },
      { ...context, operation: 'batch-operations' }
    );
  }

  // Health check with detailed information
  static async healthCheck(context?: LogContext) {
    try {
      const startTime = Date.now();

      const [connectionTest, stats] = await Promise.all([
        this.testConnection(context),
        this.getStats(context).catch(() => null) as Promise<any>, // Don't fail health check if stats fail
      ]);

      const duration = Date.now() - startTime;

      if (!connectionTest) {
        return {
          healthy: false,
          error: 'Database connection failed',
          duration,
        };
      }

      return {
        healthy: true,
        duration,
        stats,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Database health check failed', error, context);
      return {
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };
    }
  }
}

// Export the database instance with retry wrapper
export const dbWithRetry = {
  // Wrap common database operations
  execute: (query: any) => withDatabaseRetry(() => db.execute(query)),
  transaction: (fn: any) => withDatabaseRetry(() => db.transaction(fn)),
};

// Export original db for cases where retry is not needed
export { db } from '../db/client';
