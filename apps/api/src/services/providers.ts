/** @format */

import { env } from '../config/environment';
import type { Carrier } from '../db/schema/shipments';

interface ProviderConfig {
  name: string;
  apiEndpoint: string;
  apiKey?: string;
  apiSecret?: string;
  webhookUrl?: string;
  isActive: boolean;
  trackingUrl: (trackingNumber: string) => string;
  supportedServices: string[];
}

export class ProvidersService {
  private static configs: Record<Carrier, ProviderConfig> = {
    fedex: {
      name: 'FedEx',
      apiEndpoint: env.FEDEX_API_ENDPOINT,
      apiKey: env.FEDEX_API_KEY,
      apiSecret: env.FEDEX_API_SECRET,
      webhookUrl: env.FEDEX_WEBHOOK_URL,
      isActive: !!(env.FEDEX_API_KEY && env.FEDEX_API_SECRET),
      trackingUrl: (trackingNumber: string) =>
        `https://www.fedex.com/fedextrack/?trknbr=${trackingNumber}`,
      supportedServices: ['Express', 'Ground', 'Home Delivery', 'SmartPost'],
    },
    ups: {
      name: 'UPS',
      apiEndpoint: env.UPS_API_ENDPOINT,
      apiKey: env.UPS_API_KEY,
      apiSecret: env.UPS_API_SECRET,
      webhookUrl: env.UPS_WEBHOOK_URL,
      isActive: !!(env.UPS_API_KEY && env.UPS_API_SECRET),
      trackingUrl: (trackingNumber: string) =>
        `https://www.ups.com/track?tracknum=${trackingNumber}`,
      supportedServices: ['Next Day Air', 'Ground', '2nd Day Air', 'SurePost'],
    },
    dhl: {
      name: 'DHL',
      apiEndpoint: env.DHL_API_ENDPOINT,
      apiKey: env.DHL_API_KEY,
      webhookUrl: env.DHL_WEBHOOK_URL,
      isActive: !!env.DHL_API_KEY,
      trackingUrl: (trackingNumber: string) =>
        `https://www.dhl.com/en/express/tracking.html?AWB=${trackingNumber}`,
      supportedServices: ['Express', 'eCommerce', 'Parcel'],
    },
    usps: {
      name: 'USPS',
      apiEndpoint: env.USPS_API_ENDPOINT,
      apiKey: env.USPS_API_KEY,
      webhookUrl: env.USPS_WEBHOOK_URL,
      isActive: !!env.USPS_API_KEY,
      trackingUrl: (trackingNumber: string) =>
        `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingNumber}`,
      supportedServices: ['Priority Mail', 'Ground Advantage', 'Express'],
    },
    shippo: {
      name: 'Shippo (Multi-carrier)',
      apiEndpoint: env.SHIPPO_API_ENDPOINT,
      apiKey: env.SHIPPO_API_KEY,
      webhookUrl: env.SHIPPO_WEBHOOK_URL,
      isActive: !!env.SHIPPO_API_KEY,
      trackingUrl: (trackingNumber: string) =>
        `https://track.goshippo.com/${trackingNumber}`,
      supportedServices: [
        'FedEx',
        'UPS',
        'USPS',
        'DHL',
        'OnTrac',
        'LaserShip',
        'Canada Post',
      ],
    },
  };

  static getProviderConfig(carrier: Carrier): ProviderConfig {
    return this.configs[carrier];
  }

  static getAllProviders(): Record<Carrier, ProviderConfig> {
    return this.configs;
  }

  static getActiveProviders(): Record<string, ProviderConfig> {
    return Object.fromEntries(
      Object.entries(this.configs).filter(([_, config]) => config.isActive)
    );
  }

  static isProviderActive(carrier: Carrier): boolean {
    return this.configs[carrier].isActive;
  }

  static getTrackingUrl(carrier: Carrier, trackingNumber: string): string {
    return this.configs[carrier].trackingUrl(trackingNumber);
  }

  static getWebhookUrl(carrier: Carrier): string | undefined {
    return this.configs[carrier].webhookUrl;
  }

  static validateProvider(carrier: Carrier): {
    isValid: boolean;
    message?: string;
  } {
    const config = this.configs[carrier];

    if (!config.isActive) {
      return {
        isValid: false,
        message: `${config.name} API is not configured. Please add API credentials to environment variables.`,
      };
    }

    if (!config.apiKey) {
      return {
        isValid: false,
        message: `${config.name} API key is missing.`,
      };
    }

    return { isValid: true };
  }
}
