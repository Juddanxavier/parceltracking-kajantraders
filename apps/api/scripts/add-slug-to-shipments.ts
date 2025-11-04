/** @format */

import { db } from '../src/db';
import { shipment } from '../src/db/schema/shipments';
import { generateSimpleSlug } from '../src/utils/slug';
import { eq } from 'drizzle-orm';

/**
 * Migration script to add slug column and populate existing shipments
 */
async function addSlugToShipments() {
  console.log('🚀 Starting slug migration for shipments...');

  try {
    // First, let's check if we can add the column (this might fail if column doesn't exist)
    console.log('📋 Fetching existing shipments...');

    const existingShipments = await db
      .select({
        id: shipment.id,
        whitelabelCode: shipment.whitelabelCode,
        slug: shipment.slug,
      })
      .from(shipment)
      .where(eq(shipment.isActive, true));

    console.log(`📊 Found ${existingShipments.length} existing shipments`);

    // Update shipments that don't have slugs
    let updatedCount = 0;

    for (const ship of existingShipments) {
      if (!ship.slug) {
        const newSlug = generateSimpleSlug(ship.whitelabelCode);

        try {
          await db
            .update(shipment)
            .set({ slug: newSlug })
            .where(eq(shipment.id, ship.id));

          console.log(`✅ Updated shipment ${ship.id} with slug: ${newSlug}`);
          updatedCount++;
        } catch (error) {
          console.error(`❌ Failed to update shipment ${ship.id}:`, error);
        }
      }
    }

    console.log(
      `🎉 Migration completed! Updated ${updatedCount} shipments with slugs.`
    );
  } catch (error) {
    console.error('💥 Migration failed:', error);

    if (
      error instanceof Error &&
      error.message.includes('column "slug" does not exist')
    ) {
      console.log(
        '📝 The slug column does not exist yet. This is expected for new installations.'
      );
      console.log(
        '🔧 Please run the database migration first to add the slug column.'
      );
    }

    throw error;
  }
}

// Run the migration if this script is executed directly
if (require.main === module) {
  addSlugToShipments()
    .then(() => {
      console.log('✨ Migration script completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Migration script failed:', error);
      process.exit(1);
    });
}

export { addSlugToShipments };
