/** @format */

import { db } from '../db';
import { lead } from '../db/schema/leads';
import { eq, and, lte, isNotNull } from 'drizzle-orm';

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
  }> {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // Permanently delete leads that were soft-deleted 30+ days ago
      const deletedLeads = await db
        .delete(lead)
        .where(
          and(
            eq(lead.isDeleted, true),
            isNotNull(lead.deletedAt),
            lte(lead.deletedAt, thirtyDaysAgo)
          )
        )
        .returning({ id: lead.id });

      // Archive converted leads that were converted 30+ days ago
      const archivedLeads = await db
        .update(lead)
        .set({
          isArchived: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(lead.isConverted, true),
            eq(lead.isArchived, false),
            isNotNull(lead.convertedAt),
            lte(lead.convertedAt, thirtyDaysAgo)
          )
        )
        .returning({ id: lead.id });

      const deletedCount = deletedLeads.length;
      const archivedCount = archivedLeads.length;

      if (deletedCount > 0) {
        console.log(`🗑️ Permanently deleted ${deletedCount} leads`);
      }
      if (archivedCount > 0) {
        console.log(`📦 Auto-archived ${archivedCount} converted leads`);
      }

      return { deletedCount, archivedCount };
    } catch (error) {
      console.error('Error during automatic cleanup:', error);
      throw error;
    }
  }

  startScheduledCleanup(intervalHours: number = 24): void {
    if (this.cleanupInterval) {
      console.log('Cleanup service is already running');
      return;
    }

    const intervalMs = intervalHours * 60 * 60 * 1000; // Convert hours to milliseconds

    console.log(
      `🧹 Starting scheduled cleanup service (every ${intervalHours} hours)`
    );

    // Run cleanup immediately
    this.performCleanup().catch(console.error);

    // Schedule recurring cleanup
    this.cleanupInterval = setInterval(async () => {
      try {
        await this.performCleanup();
      } catch (error) {
        console.error('Scheduled cleanup failed:', error);
      }
    }, intervalMs);
  }

  stopScheduledCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      console.log('🛑 Stopped scheduled cleanup service');
    }
  }
}

export const cleanupService = LeadCleanupService.getInstance();
