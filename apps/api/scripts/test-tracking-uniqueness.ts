/** @format */

import { db } from '../src/db/client';
import { shipment } from '../src/db/schema/shipments';
import { sql } from 'drizzle-orm';

/**
 * Test that tracking number uniqueness is enforced
 */
async function testUniqueness() {
  console.log('🧪 Testing tracking number uniqueness constraint...\n');

  const testTrackingNumber = `TEST-${Date.now()}`;
  const testUserId = 'test-user-id';

  try {
    // Create first shipment
    console.log(
      `1️⃣  Creating first shipment with tracking: ${testTrackingNumber}`
    );
    const [firstShipment] = await db
      .insert(shipment)
      .values({
        userId: testUserId,
        trackingNumber: testTrackingNumber,
        whitelabelCode: `WL-TEST-${Date.now()}-1`,
        slug: `test-slug-${Date.now()}-1`,
        status: 'pending',
      })
      .returning();

    console.log(`   ✅ First shipment created: ${firstShipment.id}\n`);

    // Try to create duplicate
    console.log(
      `2️⃣  Attempting to create duplicate with same tracking number...`
    );
    try {
      await db.insert(shipment).values({
        userId: testUserId,
        trackingNumber: testTrackingNumber, // Same tracking number!
        whitelabelCode: `WL-TEST-${Date.now()}-2`,
        slug: `test-slug-${Date.now()}-2`,
        status: 'pending',
      });

      console.log(
        '   ❌ ERROR: Duplicate was allowed! Constraint not working!\n'
      );
      return false;
    } catch (error: any) {
      if (error.code === '23505') {
        console.log('   ✅ Duplicate correctly rejected!');
        console.log(`   Error: ${error.message}\n`);
      } else {
        throw error;
      }
    }

    // Clean up test data
    console.log('3️⃣  Cleaning up test data...');
    await db.execute(sql`
      DELETE FROM shipments 
      WHERE tracking_number = ${testTrackingNumber}
    `);
    console.log('   ✅ Test data cleaned up\n');

    console.log(
      '✅ All tests passed! Tracking number uniqueness is enforced.\n'
    );
    return true;
  } catch (error) {
    console.error('❌ Test failed:', error);

    // Try to clean up
    try {
      await db.execute(sql`
        DELETE FROM shipments 
        WHERE tracking_number = ${testTrackingNumber}
      `);
    } catch (cleanupError) {
      // Ignore cleanup errors
    }

    throw error;
  }
}

// Run the test
testUniqueness()
  .then((success) => {
    process.exit(success ? 0 : 1);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
