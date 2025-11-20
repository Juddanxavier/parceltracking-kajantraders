/** @format */

import { env } from '../config/environment';
import { logger } from '../utils/logger';
import type { TrackingAdapter, TrackingResponse } from './tracking-adapter';

export class ShippoAdapter implements TrackingAdapter {
  async track(trackingNumber: string): Promise<TrackingResponse> {
    if (!env.SHIPPO_API_KEY) {
      return {
        success: false,
        status: 'error',
        events: [],
        error: 'Shippo API key not configured',
      };
    }

    try {
      // Note: Shippo requires carrier code, you'd need to detect or pass it
      const res = await fetch(
        `${env.SHIPPO_API_ENDPOINT}/tracks/${trackingNumber}`,
        {
          headers: {
            Authorization: `ShippoToken ${env.SHIPPO_API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!res.ok) {
        throw new Error(`Shippo failed: ${res.status}`);
      }

      const data = await res.json();

      return {
        success: true,
        carrier: data.carrier || 'other',
        status: data.tracking_status?.status || 'pending',
        events: (data.tracking_history || []).map((e: any) => ({
          timestamp: e.status_date || new Date().toISOString(),
          status: e.status || 'in_transit',
          description: e.status_details || 'Status update',
          location: e.location?.city || '',
          carrier: data.carrier || 'other',
        })),
        estimatedDelivery: data.eta ? new Date(data.eta) : undefined,
        currentLocation: data.tracking_status?.location?.city,
      };
    } catch (error) {
      logger.error(`Shippo error for ${trackingNumber}:`, error);
      return {
        success: false,
        status: 'error',
        events: [],
        error: error instanceof Error ? error.message : 'Tracking failed',
      };
    }
  }

  async delete(trackingNumber: string) {
    // Shippo doesn't have a delete endpoint, just return success
    logger.info(`Shippo doesn't support delete for ${trackingNumber}`);
    return { success: true };
  }
}
