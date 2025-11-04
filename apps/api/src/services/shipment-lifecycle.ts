/** @format */

import { eq, and, lt, isNull } from 'drizzle-orm';
import { db } from '../db';
import { shipment } from '../db/schema/shipments';
import { logger } from '../utils/logger';

export class ShipmentLifecycleService {
  /**
   * Lifecycle stages and timing:
   *
   * 1. ACTIVE (0-30 days after delivery)
   *    - Full tracking available
   *    - White label pages work
   *    - All features enabled
   *
   * 2. COMPLETED (30-90 days after delivery)
   *    - Basic tracking only
   *    - White label still works
   *    - Detailed events archived
   *
   * 3. ARCHIVED (90-365 days after delivery)
   *    - Minimal data kept
   *    - White label shows "delivered" only
   *    - Full data moved to cold storage
   *
   * 4. DELETED (365+ days after delivery)
   *    - Completely removed
   *    - White label shows "not found"
   */

  static readonly LIFECYCLE_PERIODS = {
    COMPLETION_DAYS: 30, // Active -> Completed
    ARCHIVE_DAYS: 90, // Completed -> Archived
    DELETE_DAYS: 365, // Archived -> Deleted
  };

  /**
   * Process delivered shipments through lifecycle stages
   */
  static async processLifecycle(): Promise<{
    completed: number;
    archived: number;
    deleted: number;
  }> {
    const now = new Date();
    const results = { completed: 0, archived: 0, deleted: 0 };

    try {
      // 1. Mark delivered shipments as completed (after 30 days)
      const completionDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.COMPLETION_DAYS * 24 * 60 * 60 * 1000
      );

      const completedShipments = await db
        .update(shipment)
        .set({
          lifecycle: 'completed',
          completedAt: now,
          // Keep essential data, remove detailed tracking events
          trackingEvents: [],
          webhookData: null,
          metadata: null,
        })
        .where(
          and(
            eq(shipment.status, 'delivered'),
            eq(shipment.lifecycle, 'active'),
            lt(shipment.actualDelivery, completionDate),
            isNull(shipment.completedAt)
          )
        )
        .returning({ id: shipment.id });

      results.completed = completedShipments.length;

      // 2. Archive completed shipments (after 90 days total)
      const archiveDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.ARCHIVE_DAYS * 24 * 60 * 60 * 1000
      );

      const archivedShipments = await db
        .update(shipment)
        .set({
          lifecycle: 'archived',
          archivedAt: now,
          // Keep only essential data
          originAddress: null,
          destinationAddress: null,
          currentLocation: null,
          estimatedDelivery: null,
        })
        .where(
          and(
            eq(shipment.status, 'delivered'),
            eq(shipment.lifecycle, 'completed'),
            lt(shipment.actualDelivery, archiveDate),
            isNull(shipment.archivedAt)
          )
        )
        .returning({ id: shipment.id });

      results.archived = archivedShipments.length;

      // 3. Delete old archived shipments (after 365 days total)
      const deleteDate = new Date(
        now.getTime() - this.LIFECYCLE_PERIODS.DELETE_DAYS * 24 * 60 * 60 * 1000
      );

      const deletedShipments = await db
        .delete(shipment)
        .where(
          and(
            eq(shipment.status, 'delivered'),
            eq(shipment.lifecycle, 'archived'),
            lt(shipment.actualDelivery, deleteDate)
          )
        )
        .returning({ id: shipment.id });

      results.deleted = deletedShipments.length;

      if (
        results.completed > 0 ||
        results.archived > 0 ||
        results.deleted > 0
      ) {
        logger.info('Shipment lifecycle processing completed', results);
      }

      return results;
    } catch (error) {
      logger.error('Error processing shipment lifecycle', error);
      throw error;
    }
  }

  /**
   * Get shipment data based on lifecycle stage
   */
  static async getShipmentByWhitelabel(whitelabelCode: string) {
    const shipmentData = await db
      .select()
      .from(shipment)
      .where(eq(shipment.whitelabelCode, whitelabelCode))
      .limit(1);

    if (shipmentData.length === 0) {
      return null;
    }

    const shipmentRecord = shipmentData[0];

    // Return different data based on lifecycle stage
    switch (shipmentRecord.lifecycle) {
      case 'active':
        // Full data available
        return shipmentRecord;

      case 'completed':
        // Basic data only
        return {
          ...shipmentRecord,
          trackingEvents: [], // Events were cleared
          webhookData: null,
          metadata: null,
        };

      case 'archived':
        // Minimal data
        return {
          id: shipmentRecord.id,
          trackingNumber: shipmentRecord.trackingNumber,
          whitelabelCode: shipmentRecord.whitelabelCode,
          carrier: shipmentRecord.carrier,
          status: shipmentRecord.status,
          actualDelivery: shipmentRecord.actualDelivery,
          createdAt: shipmentRecord.createdAt,
          lifecycle: shipmentRecord.lifecycle,
          // All other fields are null
        };

      default:
        return shipmentRecord;
    }
  }

  /**
   * Manual cleanup for testing
   */
  static async forceCleanupDelivered(
    olderThanDays: number = 30
  ): Promise<number> {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000
    );

    const deleted = await db
      .delete(shipment)
      .where(
        and(
          eq(shipment.status, 'delivered'),
          lt(shipment.actualDelivery, cutoffDate)
        )
      )
      .returning({ id: shipment.id });

    logger.info(
      `Force cleanup: Deleted ${deleted.length} delivered shipments older than ${olderThanDays} days`
    );
    return deleted.length;
  }
}
