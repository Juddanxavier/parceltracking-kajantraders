/** @format */

/**
 * Generate a URL-friendly slug from a string
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with hyphens
    .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
    .substring(0, 50); // Limit length
}

/**
 * Generate a unique slug for shipment tracking
 * Format: carrier-tracking-random
 */
export function generateShipmentSlug(
  carrier: string,
  trackingNumber: string
): string {
  const carrierSlug = generateSlug(carrier);
  const trackingSlug = generateSlug(trackingNumber);
  const randomSuffix = Math.random().toString(36).substring(2, 8);

  return `${carrierSlug}-${trackingSlug}-${randomSuffix}`.substring(0, 50);
}

/**
 * Generate a simple readable slug
 * Format: track-ABC123
 */
export function generateSimpleSlug(whitelabelCode: string): string {
  const codeSlug = generateSlug(whitelabelCode);
  return `track-${codeSlug}`;
}
