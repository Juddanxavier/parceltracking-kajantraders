/** @format */

import { eq, and, lt, isNull, or } from 'drizzle-orm';
import { db } from '../db';
import { lead } from '../db/schema/leads';
import { logger } from '../utils/logger';

export class LeadLifecycleService {
  /**
   * Lead lifecycle stages and timing:
   *
   * 1. ACTIVE (ongoing)
   *    - New leads: No time limit
   *    - Contacted leads: No time limit
   *    - Active processing
   *
   * 2. COMPLETED (after conversion/failure)
   *    - Converted: 90 days after conversion
   *    - Failed: 30 days after failure
   *    - Basic data kept, notes archived
   *
   * 3. ARCHIVED (long-term storage)
   *    - Converted: 365 days after conversion
   *    - Failed: 90 days after failure
   *    - Minimal data kept
   *
   * 4. DELETED (permanent removal)
   *    - Converted: 2 years after conversion
   *    - Failed: 180 days after failure
   *    - Completely removed
   */

  static readonly LIFECYCLE_PERIODS = {
    // Converted leads (successful outcomes)
    CONVERTED_COMPLETION_DAYS: 90, // Active -> Completed
    CONVERTED_ARCHIVE_DAYS: 365, // Completed -> Archived
    CONVERTED_DELETE_DAYS: 730, // Archived -> Deleted (2 years)

    // Failed leads (unsuccessful outcomes)
    FAILED_COMPLETION_DAYS: 30, // Active -> Completed
    FAILED_ARCHIVE_DAYS: 90, // Completed -> Archived
    FAILED_DELETE_DAYS: 180, // Archived -> Deleted (6 months)
  };

  /**
   * Process leads through lifecycle stages
   */
  static async processLifecycle(): Promise<{
    convertedCompleted: number;
    failedCompleted: number;
    convertedArchived: number;
    failedArchived: number;
    convertedDeleted: number;
    failedDeleted: number;
  }> {
    const now = new Date();
    const results = {
      convertedCompleted: 0,
      failedCompleted: 0,
      convertedArchived: 0,
      failedArchived: 0,
      convertedDeleted: 0,
      failedDeleted: 0,
    };

    try {
      // 1. Mark converted leads as completed (after 90 days)
      const convertedCompletionDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.CONVERTED_COMPLETION_DAYS * 24 * 60 * 60 * 1000
      );

      const convertedCompleted = await db
        .update(lead)
        .set({
          lifecycle: 'completed',
          completedAt: now,
          // Keep essential data, clear notes for privacy
          notes: null,
        })
        .where(
          and(
            eq(lead.status, 'converted'),
            eq(lead.lifecycle, 'active'),
            lt(lead.convertedAt, convertedCompletionDate),
            isNull(lead.completedAt)
          )
        )
        .returning({ id: lead.id });

      results.convertedCompleted = convertedCompleted.length;

      // 2. Mark failed leads as completed (after 30 days)
      const failedCompletionDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.FAILED_COMPLETION_DAYS * 24 * 60 * 60 * 1000
      );

      const failedCompleted = await db
        .update(lead)
        .set({
          lifecycle: 'completed',
          completedAt: now,
          failedAt: lead.updatedAt, // Record when it was marked as failed
          notes: null, // Clear notes
        })
        .where(
          and(
            eq(lead.status, 'failed'),
            eq(lead.lifecycle, 'active'),
            lt(lead.updatedAt, failedCompletionDate),
            isNull(lead.completedAt)
          )
        )
        .returning({ id: lead.id });

      results.failedCompleted = failedCompleted.length;

      // 3. Archive converted leads (after 365 days total)
      const convertedArchiveDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.CONVERTED_ARCHIVE_DAYS * 24 * 60 * 60 * 1000
      );

      const convertedArchived = await db
        .update(lead)
        .set({
          lifecycle: 'archived',
          archivedAt: now,
          // Keep only essential data
          weight: null,
          assignedTo: null,
        })
        .where(
          and(
            eq(lead.status, 'converted'),
            eq(lead.lifecycle, 'completed'),
            lt(lead.convertedAt, convertedArchiveDate),
            isNull(lead.archivedAt)
          )
        )
        .returning({ id: lead.id });

      results.convertedArchived = convertedArchived.length;

      // 4. Archive failed leads (after 90 days total)
      const failedArchiveDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.FAILED_ARCHIVE_DAYS * 24 * 60 * 60 * 1000
      );

      const failedArchived = await db
        .update(lead)
        .set({
          lifecycle: 'archived',
          archivedAt: now,
          // Keep only essential data
          weight: null,
          assignedTo: null,
        })
        .where(
          and(
            eq(lead.status, 'failed'),
            eq(lead.lifecycle, 'completed'),
            or(
              lt(lead.failedAt, failedArchiveDate),
              and(isNull(lead.failedAt), lt(lead.updatedAt, failedArchiveDate))
            ),
            isNull(lead.archivedAt)
          )
        )
        .returning({ id: lead.id });

      results.failedArchived = failedArchived.length;

      // 5. Delete old converted leads (after 2 years total)
      const convertedDeleteDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.CONVERTED_DELETE_DAYS * 24 * 60 * 60 * 1000
      );

      const convertedDeleted = await db
        .delete(lead)
        .where(
          and(
            eq(lead.status, 'converted'),
            eq(lead.lifecycle, 'archived'),
            lt(lead.convertedAt, convertedDeleteDate)
          )
        )
        .returning({ id: lead.id });

      results.convertedDeleted = convertedDeleted.length;

      // 6. Delete old failed leads (after 6 months total)
      const failedDeleteDate = new Date(
        now.getTime() -
          this.LIFECYCLE_PERIODS.FAILED_DELETE_DAYS * 24 * 60 * 60 * 1000
      );

      const failedDeleted = await db
        .delete(lead)
        .where(
          and(
            eq(lead.status, 'failed'),
            eq(lead.lifecycle, 'archived'),
            or(
              lt(lead.failedAt, failedDeleteDate),
              and(isNull(lead.failedAt), lt(lead.updatedAt, failedDeleteDate))
            )
          )
        )
        .returning({ id: lead.id });

      results.failedDeleted = failedDeleted.length;

      // Log results
      const totalProcessed = Object.values(results).reduce(
        (sum, count) => sum + count,
        0
      );
      if (totalProcessed > 0) {
        logger.info('Lead lifecycle processing completed', results);
      }

      return results;
    } catch (error) {
      logger.error('Error processing lead lifecycle', error);
      throw error;
    }
  }

  /**
   * Legacy cleanup method for backward compatibility
   */
  static async performCleanup(): Promise<{
    deletedCount: number;
    archivedCount: number;
    failedLeadsDeletedCount: number;
  }> {
    const results = await this.processLifecycle();

    return {
      deletedCount: results.convertedDeleted + results.failedDeleted,
      archivedCount: results.convertedArchived + results.failedArchived,
      failedLeadsDeletedCount: results.failedDeleted,
    };
  }

  /**
   * Force cleanup for testing/admin use
   */
  static async forceCleanupByStatus(
    status: 'converted' | 'failed',
    olderThanDays: number
  ): Promise<number> {
    const cutoffDate = new Date(
      Date.now() - olderThanDays * 24 * 60 * 60 * 1000
    );

    let whereCondition;
    if (status === 'converted') {
      whereCondition = and(
        eq(lead.status, 'converted'),
        lt(lead.convertedAt, cutoffDate)
      );
    } else {
      whereCondition = and(
        eq(lead.status, 'failed'),
        lt(lead.updatedAt, cutoffDate)
      );
    }

    const deleted = await db
      .delete(lead)
      .where(whereCondition)
      .returning({ id: lead.id });

    logger.info(
      `Force cleanup: Deleted ${deleted.length} ${status} leads older than ${olderThanDays} days`
    );
    return deleted.length;
  }

  /**
   * Get lead statistics by lifecycle stage
   */
  static async getLifecycleStats(): Promise<{
    active: {
      new: number;
      contacted: number;
      converted: number;
      failed: number;
    };
    completed: { converted: number; failed: number };
    archived: { converted: number; failed: number };
    total: number;
  }> {
    const [activeStats, completedStats, archivedStats] = await Promise.all([
      // Active leads by status
      db
        .select({
          status: lead.status,
          count: db.$count(lead.id),
        })
        .from(lead)
        .where(eq(lead.lifecycle, 'active'))
        .groupBy(lead.status),

      // Completed leads by status
      db
        .select({
          status: lead.status,
          count: db.$count(lead.id),
        })
        .from(lead)
        .where(eq(lead.lifecycle, 'completed'))
        .groupBy(lead.status),

      // Archived leads by status
      db
        .select({
          status: lead.status,
          count: db.$count(lead.id),
        })
        .from(lead)
        .where(eq(lead.lifecycle, 'archived'))
        .groupBy(lead.status),
    ]);

    const active = { new: 0, contacted: 0, converted: 0, failed: 0 };
    const completed = { converted: 0, failed: 0 };
    const archived = { converted: 0, failed: 0 };

    activeStats.forEach((stat) => {
      active[stat.status as keyof typeof active] = stat.count;
    });

    completedStats.forEach((stat) => {
      if (stat.status === 'converted' || stat.status === 'failed') {
        completed[stat.status] = stat.count;
      }
    });

    archivedStats.forEach((stat) => {
      if (stat.status === 'converted' || stat.status === 'failed') {
        archived[stat.status] = stat.count;
      }
    });

    const total =
      Object.values(active).reduce((sum, count) => sum + count, 0) +
      Object.values(completed).reduce((sum, count) => sum + count, 0) +
      Object.values(archived).reduce((sum, count) => sum + count, 0);

    return { active, completed, archived, total };
  }
}

// Legacy cleanup service for backward compatibility
export class LeadCleanupService {
  private static instance: LeadCleanupService;
  private cleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {}

  static getInstance(): LeadCleanupService {
    if (!LeadCleanupService.instance) {
      LeadCleanupService.instance = new LeadCleanupService();
    }
    return LeadCleanupService.instance;
  }

  async performCleanup(): Promise<{
    deletedCount: number;
    archivedCount: number;
    failedLeadsDeletedCount: number;
  }> {
    return await LeadLifecycleService.performCleanup();
  }

  startScheduledCleanup(intervalHours: number = 24): void {
    if (this.cleanupInterval) {
      logger.warn('Cleanup service is already running');
      return;
    }

    const intervalMs = intervalHours * 60 * 60 * 1000;

    logger.info(
      `Starting scheduled lead lifecycle service (every ${intervalHours} hours)`
    );

    // Run cleanup immediately
    LeadLifecycleService.processLifecycle().catch((error) =>
      logger.error('Initial lead lifecycle processing failed', error)
    );

    // Schedule recurring cleanup
    this.cleanupInterval = setInterval(async () => {
      try {
        await LeadLifecycleService.processLifecycle();
      } catch (error) {
        logger.error('Scheduled lead lifecycle processing failed', error);
      }
    }, intervalMs);
  }

  stopScheduledCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      logger.info('Stopped scheduled lead lifecycle service');
    }
  }
}

export const cleanupService = LeadCleanupService.getInstance();
