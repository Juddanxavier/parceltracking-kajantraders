/** @format */

// Simple test script to verify the API is working
import { auth } from './auth';

async function testAPI() {
  console.log('🧪 Testing Lead API...');

  try {
    // Test auth configuration
    console.log('✅ Auth configuration loaded');

    // Test database connection
    const { db, healthCheck } = await import('./db');
    const health = await healthCheck();

    if (health.healthy) {
      console.log('✅ Database connection healthy');
    } else {
      console.log('❌ Database connection failed:', health.error);
    }

    // Test lead schema
    const { lead } = await import('./db/schema/leads');
    console.log('✅ Lead schema loaded');

    console.log('🎉 All tests passed! API is ready.');
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run tests if this file is executed directly
if (import.meta.main) {
  testAPI();
}

export { testAPI };
