/** @format */

import { db } from '../src/db';
import { shipment } from '../src/db/schema/shipments';
import { eq } from 'drizzle-orm';

/**
 * Simple script to check existing slugs
 */
async function checkSlugs() {
  console.log('🔍 Checking existing slugs...');

  try {
    const existingShipments = await db
      .select({
        id: shipment.id,
        whitelabelCode: shipment.whitelabelCode,
        slug: shipment.slug,
        trackingNumber: shipment.trackingNumber,
      })
      .from(shipment)
      .where(eq(shipment.isActive, true));

    console.log(`📊 Found ${existingShipments.length} shipments:`);

    existingShipments.forEach((ship, index) => {
      console.log(`${index + 1}. ID: ${ship.id}`);
      console.log(`   Whitelabel: ${ship.whitelabelCode}`);
      console.log(`   Slug: ${ship.slug || 'NULL'}`);
      console.log(`   Tracking: ${ship.trackingNumber}`);
      console.log('   ---');
    });
  } catch (error) {
    console.error('❌ Error checking slugs:', error);
    throw error;
  }
}

// Run the check if this script is executed directly
if (require.main === module) {
  checkSlugs()
    .then(() => {
      console.log('✅ Check completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Check failed:', error);
      process.exit(1);
    });
}

export { checkSlugs };
