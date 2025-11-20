/** @format */

import { db } from '../src/db/client';
import { sql } from 'drizzle-orm';

/**
 * Apply unique constraint to tracking_number column
 */
async function applyConstraint() {
  console.log('🔧 Applying unique constraint to tracking_number...\n');

  try {
    // Check if constraint already exists
    const existingConstraint = await db.execute(sql`
      SELECT constraint_name 
      FROM information_schema.table_constraints 
      WHERE table_name = 'shipments' 
        AND constraint_name = 'shipments_tracking_number_unique'
    `);

    if (existingConstraint.rows.length > 0) {
      console.log('ℹ️  Constraint already exists!');
      console.log('   No action needed.\n');
      return true;
    }

    // Apply the constraint
    await db.execute(sql`
      ALTER TABLE "shipments" 
      ADD CONSTRAINT "shipments_tracking_number_unique" 
      UNIQUE("tracking_number")
    `);

    console.log('✅ Unique constraint applied successfully!');
    console.log('   Tracking numbers are now enforced to be unique.\n');
    return true;
  } catch (error: any) {
    if (error.code === '23505') {
      console.error(
        '❌ Cannot apply constraint - duplicate tracking numbers exist!'
      );
      console.error(
        '   Run: bun run apps/api/scripts/cleanup-duplicate-tracking-numbers.ts'
      );
      console.error('   Then try again.\n');
    } else {
      console.error('❌ Error applying constraint:', error.message);
    }
    throw error;
  }
}

// Run the migration
applyConstraint()
  .then(() => {
    console.log('✅ Migration complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
