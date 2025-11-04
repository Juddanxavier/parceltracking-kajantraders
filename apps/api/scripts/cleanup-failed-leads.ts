#!/usr/bin/env bun
/** @format */

import { cleanupService } from '../src/services/cleanup';
import { closeDatabase } from '../src/db';
import { logger } from '../src/utils/logger';

async function runCleanup() {
  logger.info('Starting manual cleanup of failed leads...');

  try {
    const result = await cleanupService.performCleanup();

    logger.info(
      `Cleanup Results: ${result.deletedCount} soft-deleted, ${result.failedLeadsDeletedCount} failed, ${result.archivedCount} archived`
    );

    const totalProcessed =
      result.deletedCount +
      result.failedLeadsDeletedCount +
      result.archivedCount;

    if (totalProcessed === 0) {
      logger.info('No cleanup needed - all leads are current!');
    } else {
      logger.info(
        `Cleanup completed successfully! Processed ${totalProcessed} leads.`
      );
    }
  } catch (error) {
    logger.error('Cleanup failed', error);
    process.exit(1);
  } finally {
    await closeDatabase();
    process.exit(0);
  }
}

// Run the cleanup
runCleanup();
