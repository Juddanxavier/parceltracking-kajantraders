/** @format */

import { db } from '../src/db/client';
import { shipment } from '../src/db/schema/shipments';
import { sql, eq, inArray } from 'drizzle-orm';

/**
 * Clean up duplicate tracking numbers by keeping the oldest shipment
 * and soft-deleting the duplicates
 */
async function cleanupDuplicates() {
  console.log('🧹 Cleaning up duplicate tracking numbers...\n');

  try {
    // Find duplicates
    const duplicates = await db.execute(sql`
      SELECT 
        tracking_number,
        array_agg(id ORDER BY created_at ASC) as shipment_ids,
        array_agg(created_at ORDER BY created_at ASC) as created_dates
      FROM shipments
      WHERE tracking_number IS NOT NULL AND is_active = true
      GROUP BY tracking_number
      HAVING COUNT(*) > 1
    `);

    if (duplicates.rows.length === 0) {
      console.log('✅ No duplicate tracking numbers found!');
      return;
    }

    console.log(`Found ${duplicates.rows.length} duplicate tracking numbers\n`);

    let totalDeleted = 0;

    for (const row of duplicates.rows) {
      const data = row as any;
      const trackingNumber = data.tracking_number;
      const shipmentIds = data.shipment_ids;
      const createdDates = data.created_dates;

      // Keep the first (oldest) shipment, mark others as deleted
      const [keepId, ...deleteIds] = shipmentIds;

      console.log(`Tracking Number: ${trackingNumber}`);
      console.log(`  Keeping: ${keepId} (created: ${createdDates[0]})`);
      console.log(`  Deleting: ${deleteIds.join(', ')}`);

      if (deleteIds.length > 0) {
        await db
          .update(shipment)
          .set({
            isActive: false,
            lifecycle: 'deleted',
            updatedAt: new Date(),
          })
          .where(inArray(shipment.id, deleteIds));

        totalDeleted += deleteIds.length;
      }

      console.log('');
    }

    console.log(`✅ Cleanup complete!`);
    console.log(`   Kept: ${duplicates.rows.length} shipments`);
    console.log(`   Deleted: ${totalDeleted} duplicate shipments\n`);
  } catch (error) {
    console.error('❌ Error cleaning up duplicates:', error);
    throw error;
  }
}

// Run the cleanup
cleanupDuplicates()
  .then(() => {
    console.log('✅ Safe to apply unique constraint now!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
