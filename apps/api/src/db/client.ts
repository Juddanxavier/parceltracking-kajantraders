/** @format */

import { Pool, PoolConfig } from 'pg';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { sql } from 'drizzle-orm';
import * as schema from './schema/index.js';
import { z } from 'zod';

// Environment validation with production-ready defaults
const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  DB_POOL_MIN: z.coerce.number().min(0).default(5), // Increased for production
  DB_POOL_MAX: z.coerce.number().min(1).default(50), // Increased for production
  DB_IDLE_TIMEOUT: z.coerce.number().min(1000).default(30000),
  DB_CONNECTION_TIMEOUT: z.coerce.number().min(1000).default(10000), // Reduced for faster failures
  DB_STATEMENT_TIMEOUT: z.coerce.number().min(1000).default(30000), // Reduced for better performance
  DB_QUERY_TIMEOUT: z.coerce.number().min(1000).default(30000),
  DB_ACQUIRE_TIMEOUT: z.coerce.number().min(1000).default(60000),
});

const env = envSchema.parse(process.env);

// Production-ready connection pool configuration
const poolConfig: PoolConfig = {
  connectionString: env.DATABASE_URL,
  min: env.DB_POOL_MIN,
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: env.DB_IDLE_TIMEOUT,
  connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT,
  statement_timeout: env.DB_STATEMENT_TIMEOUT,
  query_timeout: env.DB_QUERY_TIMEOUT,
  ssl: env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false,
  application_name: 'parcel-tracking-api',
  // Additional production settings
  allowExitOnIdle: false, // Keep pool alive
  keepAlive: true, // Enable TCP keepalive
  keepAliveInitialDelayMillis: 10000, // 10 seconds
};

let pool: Pool | null = null;
let database: NodePgDatabase<typeof schema> | null = null;

function createPool(): Pool {
  if (pool) return pool;

  pool = new Pool(poolConfig);

  // Enhanced error handling
  pool.on('error', (err) => {
    console.error('[DB] Unexpected database pool error:', err.message);
  });

  pool.on('connect', () => {
    if (env.NODE_ENV === 'development') {
      console.log('[DB] New database client connected');
    }
  });

  return pool;
}

export function getDatabase(): NodePgDatabase<typeof schema> {
  if (database) return database;

  const dbPool = createPool();
  database = drizzle(dbPool, {
    schema,
    logger:
      env.NODE_ENV === 'development'
        ? {
            logQuery: (query, params) => {
              console.log('[DB] Query:', query);
              if (params && params.length > 0) {
                console.log('[DB] Params:', params);
              }
            },
          }
        : false,
  });

  return database;
}

export const db = getDatabase();

// Enhanced health check function with comprehensive metrics
export async function healthCheck(): Promise<{
  healthy: boolean;
  latency?: number;
  error?: string;
  poolStats?: any;
  dbMetrics?: any;
}> {
  try {
    // Import here to avoid circular dependencies
    const { DatabaseErrorHandler } = await import('../utils/database-retry');

    const start = Date.now();

    // Test basic connectivity
    await DatabaseErrorHandler.executeWithRetry(
      () => db.execute(sql`SELECT 1`),
      { operation: 'health-check' }
    );

    const latency = Date.now() - start;
    const poolStats = getPoolStats();

    // Get additional database metrics
    let dbMetrics = null;
    try {
      const metricsResult = await db.execute(sql`
        SELECT 
          (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()) as active_connections,
          (SELECT setting::int FROM pg_settings WHERE name = 'max_connections') as max_connections,
          pg_database_size(current_database()) as db_size_bytes,
          (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND state = 'active') as active_queries
      `);

      if (metricsResult.rows && metricsResult.rows.length > 0) {
        const metrics = metricsResult.rows[0] as any;
        dbMetrics = {
          activeConnections: parseInt(metrics.active_connections),
          maxConnections: parseInt(metrics.max_connections),
          dbSizeBytes: parseInt(metrics.db_size_bytes),
          activeQueries: parseInt(metrics.active_queries),
          connectionUtilization:
            (parseInt(metrics.active_connections) /
              parseInt(metrics.max_connections)) *
            100,
        };
      }
    } catch (metricsError) {
      console.warn('[DB] Could not fetch database metrics:', metricsError);
    }

    return {
      healthy: true,
      latency,
      poolStats,
      dbMetrics,
    };
  } catch (error) {
    console.error('[DB] Health check failed:', error);
    return {
      healthy: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      poolStats: getPoolStats(),
    };
  }
}

// Enhanced connection pool stats
export function getPoolStats() {
  if (!pool) return null;

  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
    config: {
      min: poolConfig.min,
      max: poolConfig.max,
      idleTimeoutMillis: poolConfig.idleTimeoutMillis,
      connectionTimeoutMillis: poolConfig.connectionTimeoutMillis,
    },
    healthy: pool.totalCount >= 0 && pool.totalCount <= (poolConfig.max || 50),
  };
}

// Run migrations
export async function runMigrations(): Promise<void> {
  try {
    console.log('[DB] Running database migrations...');
    await migrate(db, { migrationsFolder: './migrations' });
    console.log('[DB] Database migrations completed successfully');
  } catch (error) {
    console.error('[DB] Database migration failed:', error);
    throw error;
  }
}

// Graceful shutdown
export async function closeDatabase(): Promise<void> {
  if (pool) {
    try {
      await pool.end();
      console.log('[DB] Database connection pool closed successfully');
      pool = null;
      database = null;
    } catch (error) {
      console.error('[DB] Error closing database pool:', error);
      throw error;
    }
  }
}

// Handle process termination
process.on('SIGINT', async () => {
  console.log('[DB] Received SIGINT, closing database connections...');
  await closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('[DB] Received SIGTERM, closing database connections...');
  await closeDatabase();
  process.exit(0);
});
