#!/usr/bin/env bun
/**
 * Database Production Monitoring Script
 * Provides continuous monitoring of database health and performance metrics
 *
 * @format
 */

import { healthCheck, getPoolStats } from '../src/db';
import { DatabaseService } from '../src/services/database';
import { logger } from '../src/utils/logger';

interface MonitoringConfig {
  interval: number; // seconds
  alertThresholds: {
    connectionUtilization: number; // percentage
    queryLatency: number; // milliseconds
    poolUtilization: number; // percentage
  };
}

const defaultConfig: MonitoringConfig = {
  interval: 30, // 30 seconds
  alertThresholds: {
    connectionUtilization: 80, // Alert if > 80% of max connections used
    queryLatency: 1000, // Alert if queries take > 1 second
    poolUtilization: 90, // Alert if > 90% of pool connections used
  },
};

class DatabaseMonitor {
  private config: MonitoringConfig;
  private isRunning = false;
  private intervalId?: NodeJS.Timeout;

  constructor(config: MonitoringConfig = defaultConfig) {
    this.config = config;
  }

  async checkHealth() {
    const timestamp = new Date().toISOString();

    try {
      const [basicHealth, poolStats, dbStats] = await Promise.all([
        healthCheck(),
        Promise.resolve(getPoolStats()),
        DatabaseService.getStats({ operation: 'monitoring' }).catch(() => null),
      ]);

      const metrics = {
        timestamp,
        healthy: basicHealth.healthy,
        latency: basicHealth.latency || 0,
        pool: poolStats,
        database: basicHealth.dbMetrics,
        statistics: dbStats,
      };

      // Check for alerts
      this.checkAlerts(metrics);

      return metrics;
    } catch (error) {
      logger.error('Database monitoring check failed', error, {
        operation: 'database-monitor',
      });

      return {
        timestamp,
        healthy: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private checkAlerts(metrics: any) {
    const alerts: string[] = [];

    // Check connection utilization
    if (
      metrics.database?.connectionUtilization >
      this.config.alertThresholds.connectionUtilization
    ) {
      alerts.push(
        `High connection utilization: ${metrics.database.connectionUtilization.toFixed(1)}%`
      );
    }

    // Check query latency
    if (metrics.latency > this.config.alertThresholds.queryLatency) {
      alerts.push(`High query latency: ${metrics.latency}ms`);
    }

    // Check pool utilization
    if (metrics.pool?.totalCount && metrics.pool?.config?.max) {
      const poolUtilization =
        (metrics.pool.totalCount / metrics.pool.config.max) * 100;
      if (poolUtilization > this.config.alertThresholds.poolUtilization) {
        alerts.push(`High pool utilization: ${poolUtilization.toFixed(1)}%`);
      }
    }

    // Log alerts
    if (alerts.length > 0) {
      logger.warn(
        'Database performance alerts',
        { alerts, metrics },
        {
          operation: 'database-monitor-alert',
        }
      );
    }
  }

  start() {
    if (this.isRunning) {
      console.log('Database monitor is already running');
      return;
    }

    console.log(
      `🔍 Starting database monitor (interval: ${this.config.interval}s)`
    );
    console.log('Alert thresholds:', this.config.alertThresholds);

    this.isRunning = true;

    // Initial check
    this.performCheck();

    // Set up interval
    this.intervalId = setInterval(() => {
      this.performCheck();
    }, this.config.interval * 1000);
  }

  stop() {
    if (!this.isRunning) {
      console.log('Database monitor is not running');
      return;
    }

    console.log('🛑 Stopping database monitor');
    this.isRunning = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  private async performCheck() {
    const metrics = await this.checkHealth();

    if (metrics.healthy) {
      console.log(
        `✅ [${metrics.timestamp}] Database healthy - Latency: ${metrics.latency}ms, Pool: ${metrics.pool?.totalCount}/${metrics.pool?.config?.max}, Connections: ${metrics.database?.activeConnections}/${metrics.database?.maxConnections}`
      );
    } else {
      console.log(
        `❌ [${metrics.timestamp}] Database unhealthy - ${metrics.error || 'Unknown error'}`
      );
    }
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'check';

  switch (command) {
    case 'check':
      console.log('🔍 Running single database health check...\n');
      const monitor = new DatabaseMonitor();
      const result = await monitor.checkHealth();
      console.log(JSON.stringify(result, null, 2));
      break;

    case 'monitor':
      const interval = parseInt(args[1]) || 30;
      const monitorInstance = new DatabaseMonitor({
        ...defaultConfig,
        interval,
      });

      // Handle graceful shutdown
      process.on('SIGINT', () => {
        console.log('\n🛑 Received SIGINT, stopping monitor...');
        monitorInstance.stop();
        process.exit(0);
      });

      process.on('SIGTERM', () => {
        console.log('\n🛑 Received SIGTERM, stopping monitor...');
        monitorInstance.stop();
        process.exit(0);
      });

      monitorInstance.start();
      break;

    default:
      console.log('Usage:');
      console.log(
        '  bun scripts/database-monitor.ts check          # Single health check'
      );
      console.log(
        '  bun scripts/database-monitor.ts monitor [30]   # Continuous monitoring (interval in seconds)'
      );
      process.exit(1);
  }
}

// Run if called directly
if (import.meta.main) {
  main().catch((error) => {
    console.error('💥 Database monitor failed:', error);
    process.exit(1);
  });
}

export { DatabaseMonitor };
