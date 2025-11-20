/** @format */

import { Pool } from 'pg';
import { readFileSync } from 'fs';
import { join } from 'path';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL environment variable is not set');
  process.exit(1);
}

async function runMigration() {
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    console.log('🔄 Running carrier fix migration...');

    // Read the migration file
    const migrationPath = join(
      __dirname,
      '../migrations/20241111000001_fix_carrier_webhook.sql'
    );
    const migrationSQL = readFileSync(migrationPath, 'utf-8');

    // Execute the migration
    await pool.query(migrationSQL);

    console.log('✅ Migration completed successfully!');
    console.log('   - Cleaned up invalid carrier values');
    console.log('   - Added tracking_provider indexes');
    console.log(
      '   - Webhook endpoint now uses /webhook/:provider instead of /webhook/:carrier'
    );
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();
