/** @format */

import type { TrackingEvent } from '../db/schema/shipments';

export interface TrackingResponse {
  success: boolean;
  carrier?: string;
  status: string;
  events: TrackingEvent[];
  estimatedDelivery?: Date;
  currentLocation?: string;
  error?: string;
}

export interface DeleteResponse {
  success: boolean;
  error?: string;
}

export interface TrackingAdapter {
  track(trackingNumber: string): Promise<TrackingResponse>;
  delete(trackingNumber: string): Promise<DeleteResponse>;
}
