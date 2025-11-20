/** @format */

import { db } from '../src/db/client';
import { shipment } from '../src/db/schema/shipments';
import { sql } from 'drizzle-orm';

/**
 * Check for duplicate tracking numbers before applying unique constraint
 */
async function checkDuplicates() {
  console.log('🔍 Checking for duplicate tracking numbers...\n');

  try {
    // Check active duplicates
    const activeDuplicates = await db.execute(sql`
      SELECT 
        tracking_number,
        COUNT(*) as count,
        array_agg(id) as shipment_ids,
        array_agg(created_at) as created_dates
      FROM shipments
      WHERE tracking_number IS NOT NULL AND is_active = true
      GROUP BY tracking_number
      HAVING COUNT(*) > 1
      ORDER BY COUNT(*) DESC
    `);

    // Check all duplicates (including inactive)
    const allDuplicates = await db.execute(sql`
      SELECT 
        tracking_number,
        COUNT(*) as count,
        COUNT(*) FILTER (WHERE is_active = true) as active_count
      FROM shipments
      WHERE tracking_number IS NOT NULL
      GROUP BY tracking_number
      HAVING COUNT(*) > 1
      ORDER BY COUNT(*) DESC
    `);

    if (activeDuplicates.rows.length === 0) {
      console.log(
        '✅ No duplicate tracking numbers found among active shipments!'
      );

      if (allDuplicates.rows.length > 0) {
        console.log(
          `ℹ️  Note: Found ${allDuplicates.rows.length} tracking numbers with duplicates including inactive records.`
        );
        console.log(
          '   This is OK - inactive duplicates will not prevent the unique constraint.\n'
        );
      } else {
        console.log('   Safe to apply unique constraint.\n');
      }
      return true;
    }

    console.log(
      `⚠️  Found ${activeDuplicates.rows.length} duplicate tracking numbers among ACTIVE shipments:\n`
    );

    for (const row of activeDuplicates.rows) {
      const data = row as any;
      console.log(`Tracking Number: ${data.tracking_number}`);
      console.log(`  Active Count: ${data.count}`);
      console.log(`  Shipment IDs: ${data.shipment_ids}`);
      console.log(`  Created Dates: ${data.created_dates}`);
      console.log('');
    }

    console.log('⚠️  Action Required:');
    console.log(
      '   You need to resolve these duplicates before applying the unique constraint.'
    );
    console.log(
      '   Run: bun run apps/api/scripts/cleanup-duplicate-tracking-numbers.ts\n'
    );

    return false;
  } catch (error) {
    console.error('❌ Error checking duplicates:', error);
    throw error;
  }
}

// Run the check
checkDuplicates()
  .then((canProceed) => {
    process.exit(canProceed ? 0 : 1);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
