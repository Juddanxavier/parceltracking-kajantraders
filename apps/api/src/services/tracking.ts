/** @format */

import { env } from '../config/environment';
import { Track123Adapter } from '../adapters/track123-adapter';
import { ShippoAdapter } from '../adapters/shippo-adapter';
import type {
  TrackingAdapter,
  TrackingResponse,
} from '../adapters/tracking-adapter';

export class TrackingService {
  private static getAdapter(): TrackingAdapter {
    switch (env.TRACKING_PROVIDER) {
      case 'shippo':
        return new ShippoAdapter();
      case 'track123':
      default:
        return new Track123Adapter();
    }
  }

  static async trackShipment(
    trackingNumber: string
  ): Promise<TrackingResponse> {
    const adapter = this.getAdapter();
    return adapter.track(trackingNumber);
  }

  static async deleteTracking(trackingNumber: string) {
    const adapter = this.getAdapter();
    return adapter.delete(trackingNumber);
  }
}

export type { TrackingResponse };
