/** @format */

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Separator } from '@workspace/ui/components/separator';
import {
  IconArrowLeft,
  IconTruck,
  IconPackage,
  IconMapPin,
  IconCalendar,
  IconUser,
  IconRefresh,
  IconExternalLink,
  IconClock,
  IconCheck,
  IconAlertTriangle,
  IconX,
} from '@tabler/icons-react';
import { toast } from '@workspace/ui';
import { api } from '@workspace/api-client';

interface Address {
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
}

interface TrackingEvent {
  timestamp: string;
  status: string;
  description: string;
  location?: string;
  carrier: string;
}

interface Shipment {
  id?: string;
  trackingNumber?: string;
  whitelabelCode?: string;
  slug?: string;
  carrier?: string;
  status?: string;
  originAddress?: Address;
  destinationAddress?: Address;
  currentLocation?: string;
  estimatedDelivery?: string | Date | null;
  actualDelivery?: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  trackingEvents?: TrackingEvent[];
  assignedUserName?: string;
  tenantName?: string;
  lastTracked?: string | Date | null;
}

interface TrackingPageClientProps {
  slug: string;
}

export function TrackingPageClient({ slug }: TrackingPageClientProps) {
  const router = useRouter();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchShipment = async () => {
    try {
      setLoading(true);

      // Fetch shipment by slug
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/shipments/track/slug/${slug}`,
        {
          credentials: 'include',
        }
      );

      const data = await response.json();

      if (!data || !data.success) {
        toast.error('Shipment not found');
        router.push('/shipments');
        return;
      }

      const shipmentData = data.data as Shipment;
      setShipment(shipmentData);
    } catch (error) {
      console.error('Error fetching shipment:', error);
      toast.error('Failed to load shipment');
      router.push('/shipments');
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshTracking = async () => {
    if (!shipment?.id) return;

    try {
      setRefreshing(true);
      const response = await api.shipments({ id: shipment.id }).track.post();

      if (response.data && response.data.success) {
        toast.success('Tracking data updated');
        fetchShipment(); // Refresh the shipment data
      } else {
        const errorMessage =
          response.data?.error || 'Failed to update tracking';
        toast.error('Update Failed', {
          description: errorMessage,
        });
      }
    } catch (error) {
      console.error('Error updating tracking data:', error);
      toast.error('Connection Error', {
        description: 'Unable to connect to the server. Please try again.',
      });
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchShipment();
  }, [slug]);

  const getStatusBadgeColor = (status?: string) => {
    if (!status) return 'bg-gray-100 text-gray-800 border-gray-200';
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'in_transit':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'delivered':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'exception':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status?: string) => {
    if (!status) return <IconPackage className='h-4 w-4' />;
    switch (status) {
      case 'pending':
        return <IconClock className='h-4 w-4' />;
      case 'in_transit':
        return <IconTruck className='h-4 w-4' />;
      case 'delivered':
        return <IconCheck className='h-4 w-4' />;
      case 'exception':
        return <IconAlertTriangle className='h-4 w-4' />;
      case 'cancelled':
        return <IconX className='h-4 w-4' />;
      default:
        return <IconPackage className='h-4 w-4' />;
    }
  };

  const getCarrierColor = (carrier?: string) => {
    if (!carrier) return 'bg-gray-100 text-gray-800 border-gray-200';
    switch (carrier) {
      case 'fedex':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'ups':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'usps':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'dhl':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'shippo':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatAddress = (address?: Address) => {
    if (!address) return 'Not available';
    const parts = [
      address.street,
      address.city,
      address.state,
      address.zip,
      address.country,
    ].filter(Boolean);
    return parts.join(', ') || 'Not available';
  };

  const formatDate = (date?: string | Date | null) => {
    if (!date) return 'Not available';
    try {
      return new Date(date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'Invalid date';
    }
  };

  const getTrackingUrl = (carrier?: string, trackingNumber?: string) => {
    if (!carrier || !trackingNumber) return '#';
    const urls: Record<string, string> = {
      fedex: `https://www.fedex.com/fedextrack/?trknbr=${trackingNumber}`,
      ups: `https://www.ups.com/track?tracknum=${trackingNumber}`,
      usps: `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingNumber}`,
      dhl: `https://www.dhl.com/en/express/tracking.html?AWB=${trackingNumber}`,
      shippo: `https://track.goshippo.com/${trackingNumber}`,
    };
    return urls[carrier] || '#';
  };

  if (loading) {
    return (
      <div className='flex items-center justify-center min-h-[400px]'>
        <div className='text-center'>
          <IconTruck className='h-8 w-8 animate-pulse mx-auto mb-4 text-muted-foreground' />
          <p className='text-muted-foreground'>Loading shipment details...</p>
        </div>
      </div>
    );
  }

  if (!shipment) {
    return (
      <div className='flex items-center justify-center min-h-[400px]'>
        <div className='text-center'>
          <IconPackage className='h-8 w-8 mx-auto mb-4 text-muted-foreground' />
          <p className='text-muted-foreground'>Shipment not found</p>
          <Button
            variant='outline'
            onClick={() => router.push('/shipments')}
            className='mt-4'>
            <IconArrowLeft className='mr-2 h-4 w-4' />
            Back to Shipments
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-6 px-4 lg:px-6'>
      {/* Header */}
      <div className='flex items-center justify-between'>
        <div className='flex items-center space-x-4'>
          <Button
            variant='outline'
            size='sm'
            onClick={() => router.push('/shipments')}>
            <IconArrowLeft className='mr-2 h-4 w-4' />
            Back
          </Button>
          <div>
            <h1 className='text-3xl font-bold tracking-tight'>
              Shipment Tracking
            </h1>
            <p className='text-muted-foreground'>
              Track and monitor shipment progress
            </p>
          </div>
        </div>
        <div className='flex items-center space-x-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={handleRefreshTracking}
            disabled={refreshing}>
            <IconRefresh
              className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            />
            {refreshing ? 'Updating...' : 'Refresh'}
          </Button>
          <Button variant='outline' size='sm' asChild>
            <a
              href={getTrackingUrl(shipment.carrier, shipment.trackingNumber)}
              target='_blank'
              rel='noopener noreferrer'>
              <IconExternalLink className='mr-2 h-4 w-4' />
              Carrier Site
            </a>
          </Button>
        </div>
      </div>

      {/* Status Overview */}
      <Card>
        <CardHeader>
          <div className='flex items-center justify-between'>
            <div className='flex items-center space-x-4'>
              <div className='flex items-center space-x-2'>
                {getStatusIcon(shipment.status)}
                <CardTitle className='text-xl'>
                  {shipment.trackingNumber || 'Unknown'}
                </CardTitle>
              </div>
              <Badge className={getCarrierColor(shipment.carrier)}>
                {shipment.carrier?.toUpperCase() || 'UNKNOWN'}
              </Badge>
            </div>
            <Badge
              className={getStatusBadgeColor(shipment.status)}
              variant='outline'>
              {shipment.status?.replace('_', ' ').toUpperCase() || 'UNKNOWN'}
            </Badge>
          </div>
          <CardDescription>
            Tracking Code:{' '}
            <code className='bg-muted px-2 py-1 rounded text-sm'>
              {shipment.whitelabelCode || slug}
            </code>
          </CardDescription>
        </CardHeader>
      </Card>

      <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
        {/* Shipment Details */}
        <div className='lg:col-span-2 space-y-6'>
          {/* Addresses */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center space-x-2'>
                <IconMapPin className='h-5 w-5' />
                <span>Shipping Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-6'>
              <div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-2'>
                    Origin Address
                  </h4>
                  <p className='text-sm bg-muted/30 p-3 rounded-md'>
                    {formatAddress(shipment.originAddress)}
                  </p>
                </div>
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-2'>
                    Destination Address
                  </h4>
                  <p className='text-sm bg-muted/30 p-3 rounded-md'>
                    {formatAddress(shipment.destinationAddress)}
                  </p>
                </div>
              </div>

              {shipment.currentLocation && (
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-2'>
                    Current Location
                  </h4>
                  <div className='flex items-center space-x-2 bg-blue-50 p-3 rounded-md border border-blue-200'>
                    <IconMapPin className='h-4 w-4 text-blue-600' />
                    <span className='text-sm font-medium'>
                      {shipment.currentLocation}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tracking Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center space-x-2'>
                <IconClock className='h-5 w-5' />
                <span>Tracking Timeline</span>
              </CardTitle>
              <CardDescription>
                Shipment progress and status updates
              </CardDescription>
            </CardHeader>
            <CardContent>
              {shipment.trackingEvents && shipment.trackingEvents.length > 0 ? (
                <div className='space-y-4'>
                  {shipment.trackingEvents
                    .sort(
                      (a, b) =>
                        new Date(b.timestamp).getTime() -
                        new Date(a.timestamp).getTime()
                    )
                    .map((event, index) => (
                      <div key={index} className='flex space-x-4'>
                        <div className='flex flex-col items-center'>
                          <div
                            className={`w-3 h-3 rounded-full border-2 ${
                              index === 0
                                ? 'bg-blue-600 border-blue-600'
                                : 'bg-muted border-muted-foreground/30'
                            }`}
                          />
                          {index < shipment.trackingEvents!.length - 1 && (
                            <div className='w-px h-8 bg-muted-foreground/20 mt-2' />
                          )}
                        </div>
                        <div className='flex-1 pb-4'>
                          <div className='flex items-center justify-between'>
                            <p className='font-medium text-sm'>
                              {event.description}
                            </p>
                            <Badge variant='outline' className='text-xs'>
                              {event.status.replace('_', ' ')}
                            </Badge>
                          </div>
                          <div className='flex items-center space-x-4 mt-1 text-xs text-muted-foreground'>
                            <span>{formatDate(event.timestamp)}</span>
                            {event.location && (
                              <>
                                <span>•</span>
                                <span className='flex items-center space-x-1'>
                                  <IconMapPin className='h-3 w-3' />
                                  <span>{event.location}</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className='text-center py-8 text-muted-foreground'>
                  <IconClock className='h-8 w-8 mx-auto mb-2 opacity-50' />
                  <p>No tracking events available</p>
                  <p className='text-xs mt-1'>
                    Try refreshing to get the latest updates
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className='space-y-6'>
          {/* Delivery Information */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center space-x-2'>
                <IconCalendar className='h-5 w-5' />
                <span>Delivery Info</span>
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              {shipment.estimatedDelivery && (
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                    Estimated Delivery
                  </h4>
                  <p className='text-sm bg-green-50 p-2 rounded border border-green-200'>
                    {formatDate(shipment.estimatedDelivery)}
                  </p>
                </div>
              )}

              {shipment.actualDelivery && (
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                    Actual Delivery
                  </h4>
                  <p className='text-sm bg-green-50 p-2 rounded border border-green-200'>
                    {formatDate(shipment.actualDelivery)}
                  </p>
                </div>
              )}

              <Separator />

              <div>
                <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                  Created
                </h4>
                <p className='text-sm'>{formatDate(shipment.createdAt)}</p>
              </div>

              <div>
                <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                  Last Updated
                </h4>
                <p className='text-sm'>{formatDate(shipment.updatedAt)}</p>
              </div>

              {shipment.lastTracked && (
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                    Last Tracked
                  </h4>
                  <p className='text-sm'>{formatDate(shipment.lastTracked)}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Assignment Information */}
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center space-x-2'>
                <IconUser className='h-5 w-5' />
                <span>Assignment</span>
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div>
                <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                  Assigned To
                </h4>
                <p className='text-sm'>
                  {shipment.assignedUserName || 'Unassigned'}
                </p>
              </div>

              {shipment.tenantName && (
                <div>
                  <h4 className='font-medium text-sm text-muted-foreground mb-1'>
                    Tenant
                  </h4>
                  <p className='text-sm'>{shipment.tenantName}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
