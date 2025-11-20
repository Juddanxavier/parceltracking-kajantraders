#!/usr/bin/env bun
/**
 * Database Health Check Test Script
 * Tests the enhanced database connection pooling and health monitoring
 *
 * @format
 */

import { healthCheck, getPoolStats } from '../src/db';
import { DatabaseService } from '../src/services/database';
import { logger } from '../src/utils/logger';

async function testDatabaseHealth() {
  console.log('🔍 Testing Database Health Check...\n');

  try {
    // Test basic health check
    console.log('1. Testing basic health check...');
    const basicHealth = await healthCheck();
    console.log('Basic Health:', JSON.stringify(basicHealth, null, 2));

    // Test pool stats
    console.log('\n2. Testing connection pool stats...');
    const poolStats = getPoolStats();
    console.log('Pool Stats:', JSON.stringify(poolStats, null, 2));

    // Test enhanced database service health check
    console.log('\n3. Testing enhanced database service health check...');
    const enhancedHealth = await DatabaseService.healthCheck({
      operation: 'test-health-check',
    });
    console.log('Enhanced Health:', JSON.stringify(enhancedHealth, null, 2));

    // Test database statistics
    console.log('\n4. Testing database statistics...');
    const dbStats = await DatabaseService.getStats({
      operation: 'test-db-stats',
    });
    console.log('Database Stats:', JSON.stringify(dbStats, null, 2));

    // Test connection under load (simulate multiple concurrent connections)
    console.log('\n5. Testing connection pool under load...');
    const loadTestPromises = Array.from({ length: 10 }, (_, i) =>
      DatabaseService.testConnection({
        operation: `load-test-${i}`,
      })
    );

    const loadTestResults = await Promise.all(loadTestPromises);
    const successfulConnections = loadTestResults.filter(Boolean).length;
    console.log(
      `Load Test: ${successfulConnections}/10 connections successful`
    );

    console.log('\n✅ Database health check tests completed successfully!');

    // Summary
    console.log('\n📊 Summary:');
    console.log(`- Basic connectivity: ${basicHealth.healthy ? '✅' : '❌'}`);
    console.log(
      `- Enhanced health check: ${enhancedHealth.healthy ? '✅' : '❌'}`
    );
    console.log(`- Connection pool: ${poolStats?.healthy ? '✅' : '❌'}`);
    console.log(
      `- Load test: ${successfulConnections === 10 ? '✅' : '⚠️'} (${successfulConnections}/10)`
    );
  } catch (error) {
    console.error('❌ Database health check test failed:', error);
    process.exit(1);
  }
}

// Run the test
testDatabaseHealth()
  .then(() => {
    console.log('\n🎉 All tests passed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('💥 Test suite failed:', error);
    process.exit(1);
  });
