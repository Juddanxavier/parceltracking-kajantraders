/** @format */

import { env } from '../config/environment';
import { logger } from '../utils/logger';
import { ProvidersService } from './providers';
import type { Carrier, TrackingEvent } from '../db/schema/shipments';

interface TrackingResponse {
  status: string;
  events: TrackingEvent[];
  estimatedDelivery?: Date;
  currentLocation?: string;
  originAddress?: {
    street?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
  };
  destinationAddress?: {
    street?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
  };
}

export class TrackingService {
  static async trackShipment(
    carrier: Carrier,
    trackingNumber: string
  ): Promise<TrackingResponse | null> {
    try {
      // Validate provider is active
      const validation = ProvidersService.validateProvider(carrier);
      if (!validation.isValid) {
        logger.warn(
          `Provider validation failed for ${carrier}: ${validation.message}`
        );
        return null;
      }

      switch (carrier) {
        case 'fedex':
          return await this.trackFedEx(trackingNumber);
        case 'ups':
          return await this.trackUPS(trackingNumber);
        case 'dhl':
          return await this.trackDHL(trackingNumber);
        case 'usps':
          return await this.trackUSPS(trackingNumber);
        case 'shippo':
          return await this.trackShippo(trackingNumber);
        default:
          throw new Error(`Unsupported carrier: ${carrier}`);
      }
    } catch (error) {
      logger.error(
        `Error tracking ${carrier} shipment ${trackingNumber}`,
        error
      );
      return null;
    }
  }

  private static async trackFedEx(
    trackingNumber: string
  ): Promise<TrackingResponse | null> {
    if (!env.FEDEX_API_KEY || !env.FEDEX_API_SECRET) {
      logger.warn('FedEx API credentials not configured');
      return null;
    }

    // FedEx API implementation
    const config = ProvidersService.getProviderConfig('fedex');
    const response = await fetch(
      `${config.apiEndpoint}/track/v1/trackingnumbers`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-locale': 'en_US',
          Authorization: `Bearer ${env.FEDEX_API_KEY}`,
        },
        body: JSON.stringify({
          includeDetailedScans: true,
          trackingInfo: [{ trackingNumberInfo: { trackingNumber } }],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`FedEx API error: ${response.statusText}`);
    }

    const data = await response.json();

    // Transform FedEx response to our format
    const trackInfo = data.output?.completeTrackResults?.[0]?.trackResults?.[0];
    if (!trackInfo) return null;

    return {
      status: this.mapFedExStatus(trackInfo.latestStatusDetail?.code),
      events:
        trackInfo.scanEvents?.map((event: any) => ({
          timestamp: event.date,
          status: this.mapFedExStatus(event.eventType),
          description: event.eventDescription,
          location: event.scanLocation?.city,
          carrier: 'fedex',
        })) || [],
      estimatedDelivery: trackInfo.estimatedDeliveryTimeWindow?.window?.ends
        ? new Date(trackInfo.estimatedDeliveryTimeWindow.window.ends)
        : undefined,
      currentLocation: trackInfo.latestStatusDetail?.scanLocation?.city,
      originAddress: {
        city: trackInfo.shipperInformation?.address?.city,
        state: trackInfo.shipperInformation?.address?.stateOrProvinceCode,
        zip: trackInfo.shipperInformation?.address?.postalCode,
        country: trackInfo.shipperInformation?.address?.countryCode,
      },
      destinationAddress: {
        city: trackInfo.recipientInformation?.address?.city,
        state: trackInfo.recipientInformation?.address?.stateOrProvinceCode,
        zip: trackInfo.recipientInformation?.address?.postalCode,
        country: trackInfo.recipientInformation?.address?.countryCode,
      },
    };
  }

  private static async trackUPS(
    trackingNumber: string
  ): Promise<TrackingResponse | null> {
    if (!env.UPS_API_KEY) {
      logger.warn('UPS API credentials not configured');
      return null;
    }

    // UPS API implementation
    const config = ProvidersService.getProviderConfig('ups');
    const response = await fetch(
      `${config.apiEndpoint}/track/v1/details/${trackingNumber}`,
      {
        headers: {
          AccessLicenseNumber: env.UPS_API_KEY,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`UPS API error: ${response.statusText}`);
    }

    const data = await response.json();

    // Transform UPS response
    const shipment = data.trackResponse?.shipment?.[0];
    if (!shipment) return null;

    return {
      status: this.mapUPSStatus(shipment.deliveryDetail?.[0]?.type?.code),
      events:
        shipment.package?.[0]?.activity?.map((event: any) => ({
          timestamp: `${event.date} ${event.time}`,
          status: this.mapUPSStatus(event.status?.type),
          description: event.status?.description,
          location: event.location?.address?.city,
          carrier: 'ups',
        })) || [],
      estimatedDelivery: shipment.deliveryDetail?.[0]?.date
        ? new Date(shipment.deliveryDetail[0].date)
        : undefined,
      currentLocation:
        shipment.package?.[0]?.currentStatus?.location?.address?.city,
    };
  }

  private static async trackDHL(
    trackingNumber: string
  ): Promise<TrackingResponse | null> {
    if (!env.DHL_API_KEY) {
      logger.warn('DHL API credentials not configured');
      return null;
    }

    // DHL API implementation
    const config = ProvidersService.getProviderConfig('dhl');
    const response = await fetch(
      `${config.apiEndpoint}/track/shipments?trackingNumber=${trackingNumber}`,
      {
        headers: {
          'DHL-API-Key': env.DHL_API_KEY,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`DHL API error: ${response.statusText}`);
    }

    const data = await response.json();

    // Transform DHL response
    const shipment = data.shipments?.[0];
    if (!shipment) return null;

    return {
      status: this.mapDHLStatus(shipment.status?.statusCode),
      events:
        shipment.events?.map((event: any) => ({
          timestamp: event.timestamp,
          status: this.mapDHLStatus(event.statusCode),
          description: event.description,
          location: event.location?.address?.addressLocality,
          carrier: 'dhl',
        })) || [],
      estimatedDelivery: shipment.estimatedTimeOfDelivery
        ? new Date(shipment.estimatedTimeOfDelivery)
        : undefined,
      currentLocation: shipment.status?.location?.address?.addressLocality,
    };
  }

  private static async trackUSPS(
    trackingNumber: string
  ): Promise<TrackingResponse | null> {
    if (!env.USPS_API_KEY) {
      logger.warn('USPS API credentials not configured');
      return null;
    }

    // USPS API implementation
    const config = ProvidersService.getProviderConfig('usps');
    const response = await fetch(
      `${config.apiEndpoint}/ShippingAPI.dll?API=TrackV2&XML=<TrackRequest USERID="${env.USPS_API_KEY}"><TrackID ID="${trackingNumber}"></TrackID></TrackRequest>`
    );

    if (!response.ok) {
      throw new Error(`USPS API error: ${response.statusText}`);
    }

    const xmlText = await response.text();
    // Parse XML response (simplified - would need proper XML parser)

    return {
      status: 'in_transit', // Simplified
      events: [],
    };
  }

  private static mapFedExStatus(code: string): string {
    const statusMap: Record<string, string> = {
      DL: 'delivered',
      IT: 'in_transit',
      PU: 'pending',
      EX: 'exception',
    };
    return statusMap[code] || 'in_transit';
  }

  private static mapUPSStatus(code: string): string {
    const statusMap: Record<string, string> = {
      D: 'delivered',
      I: 'in_transit',
      P: 'pending',
      X: 'exception',
    };
    return statusMap[code] || 'in_transit';
  }

  private static mapDHLStatus(code: string): string {
    const statusMap: Record<string, string> = {
      delivered: 'delivered',
      transit: 'in_transit',
      pickup: 'pending',
      failure: 'exception',
    };
    return statusMap[code] || 'in_transit';
  }

  private static async trackShippo(
    trackingNumber: string
  ): Promise<TrackingResponse | null> {
    if (!env.SHIPPO_API_KEY) {
      logger.warn('Shippo API credentials not configured');
      return null;
    }

    try {
      logger.info(`Tracking with Shippo API: ${trackingNumber}`);

      // Handle Shippo test tracking numbers
      if (trackingNumber.startsWith('SHIPPO_')) {
        logger.info(`Using Shippo test data for: ${trackingNumber}`);
        return this.getShippoTestData(trackingNumber);
      }

      // Shippo API implementation - First create/register the tracking
      const config = ProvidersService.getProviderConfig('shippo');

      // First, try to create/register the tracking number with Shippo
      const createResponse = await fetch(`${config.apiEndpoint}/tracks/`, {
        method: 'POST',
        headers: {
          Authorization: `ShippoToken ${env.SHIPPO_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          carrier: this.detectCarrierFromTrackingNumber(trackingNumber),
          tracking_number: trackingNumber,
        }),
      });

      if (!createResponse.ok) {
        const createError = await createResponse.text();
        logger.warn(
          `Shippo create tracking failed: ${createResponse.status} - ${createError}`
        );
      }

      // Now try to get the tracking information
      const response = await fetch(
        `${config.apiEndpoint}/tracks/${trackingNumber}`,
        {
          headers: {
            Authorization: `ShippoToken ${env.SHIPPO_API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info(`Shippo API response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        logger.error(`Shippo API error: ${response.status} - ${errorText}`);
        return null;
      }

      const data = await response.json();
      logger.info('Shippo API response data:', JSON.stringify(data, null, 2));

      // Transform Shippo response
      if (!data.tracking_status) {
        logger.warn('No tracking_status in Shippo response');
        return null;
      }

      return {
        status: this.mapShippoStatus(data.tracking_status.status),
        events:
          data.tracking_history?.map((event: any) => ({
            timestamp: event.status_date,
            status: this.mapShippoStatus(event.status),
            description: event.status_details || event.status,
            location: event.location
              ? `${event.location.city}, ${event.location.state}`
              : undefined,
            carrier: 'shippo',
          })) || [],
        estimatedDelivery: data.eta ? new Date(data.eta) : undefined,
        currentLocation: data.tracking_status.location
          ? `${data.tracking_status.location.city}, ${data.tracking_status.location.state}`
          : undefined,
        originAddress: data.address_from
          ? {
              street: data.address_from.street1,
              city: data.address_from.city,
              state: data.address_from.state,
              zip: data.address_from.zip,
              country: data.address_from.country,
            }
          : undefined,
        destinationAddress: data.address_to
          ? {
              street: data.address_to.street1,
              city: data.address_to.city,
              state: data.address_to.state,
              zip: data.address_to.zip,
              country: data.address_to.country,
            }
          : undefined,
      };
    } catch (error) {
      logger.error(`Error in trackShippo for ${trackingNumber}:`, error);
      return null;
    }
  }

  private static mapShippoStatus(status: string): string {
    const statusMap: Record<string, string> = {
      UNKNOWN: 'pending',
      PRE_TRANSIT: 'pending',
      TRANSIT: 'in_transit',
      DELIVERED: 'delivered',
      RETURNED: 'exception',
      FAILURE: 'exception',
    };
    return statusMap[status] || 'in_transit';
  }

  private static detectCarrierFromTrackingNumber(
    trackingNumber: string
  ): string {
    // Detect carrier based on tracking number format
    if (trackingNumber.match(/^1Z[0-9A-Z]{16}$/)) {
      return 'ups';
    } else if (
      trackingNumber.match(/^\d{12}$/) ||
      trackingNumber.match(/^\d{14}$/)
    ) {
      return 'fedex';
    } else if (trackingNumber.match(/^\d{22}$/)) {
      return 'usps';
    } else if (trackingNumber.match(/^\d{10,11}$/)) {
      return 'dhl';
    } else if (trackingNumber.startsWith('SHIPPO_')) {
      // Shippo test tracking numbers
      return 'shippo_test';
    }

    // Default to ups if we can't detect
    return 'ups';
  }

  private static getShippoTestData(trackingNumber: string): TrackingResponse {
    // Return mock data for Shippo test tracking numbers
    const testData: Record<string, TrackingResponse> = {
      SHIPPO_DELIVERED: {
        status: 'delivered',
        events: [
          {
            timestamp: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
            status: 'in_transit',
            description: 'Package in transit',
            location: 'San Francisco, CA',
            carrier: 'shippo',
          },
          {
            timestamp: new Date().toISOString(),
            status: 'delivered',
            description: 'Package delivered',
            location: 'New York, NY',
            carrier: 'shippo',
          },
        ],
        estimatedDelivery: new Date(),
        currentLocation: 'New York, NY',
        originAddress: {
          street: '123 Test St',
          city: 'San Francisco',
          state: 'CA',
          zip: '94105',
          country: 'US',
        },
        destinationAddress: {
          street: '456 Demo Ave',
          city: 'New York',
          state: 'NY',
          zip: '10001',
          country: 'US',
        },
      },
      SHIPPO_TRANSIT: {
        status: 'in_transit',
        events: [
          {
            timestamp: new Date(Date.now() - 43200000).toISOString(), // 12 hours ago
            status: 'in_transit',
            description: 'Package in transit',
            location: 'Chicago, IL',
            carrier: 'shippo',
          },
        ],
        estimatedDelivery: new Date(Date.now() + 86400000), // Tomorrow
        currentLocation: 'Chicago, IL',
        originAddress: {
          street: '123 Test St',
          city: 'San Francisco',
          state: 'CA',
          zip: '94105',
          country: 'US',
        },
        destinationAddress: {
          street: '456 Demo Ave',
          city: 'New York',
          state: 'NY',
          zip: '10001',
          country: 'US',
        },
      },
    };

    return (
      testData[trackingNumber] || {
        status: 'pending',
        events: [],
      }
    );
  }
}
