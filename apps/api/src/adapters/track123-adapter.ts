/** @format */

import { env } from '../config/environment';
import { logger } from '../utils/logger';
import type {
  TrackingAdapter,
  TrackingResponse,
  DeleteResponse,
} from './tracking-adapter';

export class Track123Adapter implements TrackingAdapter {
  async track(trackingNumber: string): Promise<TrackingResponse> {
    if (!env.TRACK123_API_KEY) {
      return {
        success: false,
        status: 'error',
        events: [],
        error: 'Track123 API key not configured',
      };
    }

    try {
      const headers = {
        'Content-Type': 'application/json',
        'Track123-Api-Secret': env.TRACK123_API_KEY,
      };

      // Import tracking number
      await fetch(
        `${env.TRACK123_API_ENDPOINT}/gateway/open-api/tk/v2.1/track/import`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify([{ trackNo: trackingNumber }]),
        }
      );

      // Query tracking data
      const res = await fetch(
        `${env.TRACK123_API_ENDPOINT}/gateway/open-api/tk/v2.1/track/query`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ trackNos: [trackingNumber] }),
        }
      );

      if (!res.ok) {
        throw new Error(`Track123 failed: ${res.status}`);
      }

      const result = await res.json();
      const data = result.data?.accepted?.content?.[0];
      console.log('result::::', result);
      console.log('data::::', data);
      if (!data) {
        return {
          success: true,
          carrier: 'other',
          status: 'pending',
          events: [],
          error: 'No tracking info available yet',
        };
      }

      const events = data.trackInfo || [];
      const latestEvent = events[0];

      return {
        success: true,
        carrier: data.localLogisticsInfo || 'other',
        status: data.transitStatus || 'pending',
        events: events.map((e: any) => ({
          timestamp: e.eventTime || new Date().toISOString(),
          status: e.stage || 'in_transit',
          description: e.eventDetail || 'Status update',
          location: e.address || '',
          carrier: data.courierCode || 'other',
        })),
        estimatedDelivery: data.updateTime
          ? new Date(data.updateTime)
          : undefined,
        currentLocation: latestEvent?.eventDetail || latestEvent?.address,
      };
    } catch (error) {
      logger.error(`Track123 error for ${trackingNumber}:`, error);
      return {
        success: false,
        status: 'error',
        events: [],
        error: error instanceof Error ? error.message : 'Tracking failed',
      };
    }
  }

  async retrack(trackingNumber: string): Promise<TrackingResponse> {
    if (!env.TRACK123_API_KEY) {
      return {
        success: false,
        status: 'error',
        events: [],
        error: 'Track123 API key not configured',
      };
    }
    try {
      const headers = {
        'Content-Type': 'application/json',
        'Track123-Api-Secret': env.TRACK123_API_KEY,
      };

      // Query tracking data
      const res = await fetch(
        `${env.TRACK123_API_ENDPOINT}/gateway/open-api/tk/v2.1/track/query`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ trackNos: [trackingNumber] }),
        }
      );

      if (!res.ok) {
        throw new Error(`Track123 failed: ${res.status}`);
      }

      const result = await res.json();
      console.log('result', result);
      const data = result.data?.accepted?.content?.[0];

      if (!data) {
        return {
          success: true,
          carrier: 'other',
          status: 'pending',
          events: [],
          error: 'No tracking info available yet',
        };
      }

      const events = data.trackInfo || [];
      const latestEvent = events[0];

      return {
        success: true,
        carrier: data.courierCode || 'other',
        status: data.status || 'pending',
        events: events.map((e: any) => ({
          timestamp: e.eventTime || new Date().toISOString(),
          status: e.stage || 'in_transit',
          description: e.eventDetail || 'Status update',
          location: e.address || '',
          carrier: data.courierCode || 'other',
        })),
        estimatedDelivery: data.updateTime
          ? new Date(data.updateTime)
          : undefined,
        currentLocation: latestEvent?.eventDetail || latestEvent?.address,
      };
    } catch (error) {
      logger.error(`Track123 error for ${trackingNumber}:`, error);
      return {
        success: false,
        status: 'error',
        events: [],
        error: error instanceof Error ? error.message : 'Tracking failed',
      };
    }
  }

  async delete(trackingNumber: string): Promise<DeleteResponse> {
    if (!env.TRACK123_API_KEY) {
      return {
        success: false,
        error: 'Track123 API key not configured',
      };
    }

    try {
      const headers = {
        'Content-Type': 'application/json',
        'Track123-Api-Secret': env.TRACK123_API_KEY,
      };

      const res = await fetch(
        `${env.TRACK123_API_ENDPOINT}/gateway/open-api/tk/v2.1/track/delete`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ trackNos: [trackingNumber] }),
        }
      );

      if (!res.ok) {
        throw new Error(`Track123 delete failed: ${res.status}`);
      }

      return { success: true };
    } catch (error) {
      logger.error(`Track123 delete error for ${trackingNumber}:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Delete failed',
      };
    }
  }
}
