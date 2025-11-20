/** @format */

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShipmentsTable } from '../../../components/shipments-table';
import { DataTablePagination } from '@workspace/ui/components/data-table-pagination';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { Badge } from '@workspace/ui/components/badge';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@workspace/ui/components/sheet';
import { Button } from '@workspace/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@workspace/ui/components/dialog';
import { Input } from '@workspace/ui/components/input';
import { Label } from '@workspace/ui/components/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import {
  IconTrendingUp,
  IconTrendingDown,
  IconTruck,
  IconPackage,
  IconMapPin,
  IconCalendar,
  IconUser,
  IconPlus,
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

type Shipment = {
  id: string;
  trackingNumber: string;
  whitelabelCode: string;
  slug?: string;
  carrier: string;
  status: string;
  originAddress?: Address;
  destinationAddress?: Address;
  currentLocation?: string;
  estimatedDelivery?: string | Date | null;
  createdAt: string | Date;
  assignedUserName?: string;
  tenantName?: string;
};

type ShipmentStats = {
  overview: {
    totalShipments: number;
    activeShipments: number;
    deliveredShipments: number;
    inTransitShipments: number;
    deliveryRate: number;
    recentShipments: number;
  };
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
  carrierBreakdown: Array<{
    carrier: string;
    count: number;
  }>;
};

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function ShipmentsPageClient() {
  const router = useRouter();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [stats, setStats] = useState<ShipmentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(
    null
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newShipment, setNewShipment] = useState({
    trackingNumber: '',
    assignedTo: '',
    // Carrier is auto-detected by Track123 or determined by Shippo
    // Tracking provider is configured in .env (DEFAULT_TRACKING_PROVIDER)
  });

  // Helper function to calculate stats from current shipments data
  const calculateStatsFromShipments = (
    shipmentsData: Shipment[]
  ): ShipmentStats => {
    const totalShipments = shipmentsData.length;
    const activeShipments = shipmentsData.filter(
      (shipment) =>
        shipment.status === 'pending' || shipment.status === 'in_transit'
    ).length;
    const deliveredShipments = shipmentsData.filter(
      (shipment) => shipment.status === 'delivered'
    ).length;
    const inTransitShipments = shipmentsData.filter(
      (shipment) => shipment.status === 'in_transit'
    ).length;
    const deliveryRate =
      totalShipments > 0
        ? Math.round((deliveredShipments / totalShipments) * 100)
        : 0;
    const recentShipments = shipmentsData.filter((shipment) => {
      const shipmentDate = new Date(shipment.createdAt);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return shipmentDate >= weekAgo;
    }).length;

    const statusBreakdown = [
      'pending',
      'in_transit',
      'delivered',
      'exception',
      'cancelled',
    ].map((status) => ({
      status,
      count: shipmentsData.filter((shipment) => shipment.status === status)
        .length,
    }));

    // Group by actual carriers (FedEx, UPS, etc.), not tracking providers
    const carrierBreakdown = [
      'fedex',
      'ups',
      'usps',
      'dhl',
      'china_post',
      'other',
    ].map((carrier) => ({
      carrier,
      count: shipmentsData.filter((shipment) => shipment.carrier === carrier)
        .length,
    }));

    return {
      overview: {
        totalShipments,
        activeShipments,
        deliveredShipments,
        inTransitShipments,
        deliveryRate,
        recentShipments,
      },
      statusBreakdown,
      carrierBreakdown,
    };
  };

  const fetchShipments = async () => {
    try {
      setLoading(true);
      console.log('Fetching shipments...');

      const response = await api.shipments.get();
      console.log('Shipments response status:', response.status);
      console.log('Shipments response data:', response.data);
      console.log('Shipments response error:', response.error);

      if (response.data && response.data.success) {
        const shipmentsData = response.data.data as Shipment[];
        console.log('Successfully fetched shipments:', shipmentsData.length);
        console.log('Shipments data:', shipmentsData);
        setShipments(shipmentsData);
        setStats(calculateStatsFromShipments(shipmentsData));
        setStatsLoading(false);
      } else {
        console.error(
          'Failed to fetch shipments - response not successful:',
          response
        );

        // Check if it's an auth error
        if (response.status === 401) {
          toast.error('Authentication required. Please log in.');
        } else if (response.status === 403) {
          toast.error('Access denied. Admin privileges required.');
        } else {
          toast.error(
            `Failed to fetch shipments: ${response.data?.error || response.error || 'Unknown error'}`
          );
        }
      }
    } catch (error) {
      console.error('Error fetching shipments:', error);

      // More detailed error handling
      if (error instanceof Error) {
        if (error.message.includes('fetch')) {
          toast.error('Network error: Unable to connect to API server');
        } else {
          toast.error(`Error: ${error.message}`);
        }
      } else {
        toast.error('Failed to fetch shipments - unknown error');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchAssignableUsers = async () => {
    try {
      const response = await api.shipments.users.assignable.get();

      if (response.data && response.data.success) {
        setUsers(response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  useEffect(() => {
    fetchShipments();
    fetchAssignableUsers();
  }, []);

  const handleShipmentClick = (shipment: Shipment) => {
    setSelectedShipment(shipment);
    setSheetOpen(true);
    console.log('Shipment clicked:', shipment);
  };

  const handleViewTracking = (shipmentId: string) => {
    const shipment = shipments.find((s) => s.id === shipmentId);
    if (shipment?.slug) {
      router.push(`/shipments/${shipment.slug}`);
    } else {
      toast.error('Shipment not found');
    }
  };

  const handleRetrack = async (shipmentId: string) => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/shipments/${shipmentId}/retrack`,
        {
          method: 'POST',
          credentials: 'include',
        }
      );

      const data = await response.json();

      if (!data.success) {
        toast.error(data.error || 'Failed to refresh tracking data');
        return;
      }

      toast.success('Tracking data refreshed successfully');
      fetchShipments(); // Reload the shipments list
    } catch (error) {
      console.error('Error retracking:', error);
      toast.error('Failed to refresh tracking data');
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'in_transit':
        return 'bg-blue-100 text-blue-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'exception':
        return 'bg-red-100 text-red-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleRefreshTracking = async (shipmentId: string) => {
    try {
      const response = await api.shipments({ id: shipmentId }).track.post();

      if (response.data && response.data.success) {
        toast.success('Tracking data updated');
        fetchShipments(); // Refresh the list
      } else {
        const errorMessage =
          response.data?.error || 'Failed to update tracking';

        if (errorMessage.includes('not found')) {
          toast.error('Shipment Not Found', {
            description:
              'This shipment could not be found. It may have been deleted or you may not have access to it.',
          });
        } else if (errorMessage.includes('Unable to fetch')) {
          toast.error('Carrier Connection Failed', {
            description:
              "We couldn't connect to the shipping carrier to get updated tracking information. Please try again later.",
          });
        } else {
          toast.error('Update Failed', {
            description: errorMessage,
          });
        }
      }
    } catch (error) {
      console.error('Error updating tracking data:', error);
      toast.error('Connection Error', {
        description:
          'Unable to connect to the server. Please check your connection and try again.',
      });
    }
  };

  const handleCreateShipment = async () => {
    if (!newShipment.trackingNumber) {
      toast.error('Please enter a tracking number');
      return;
    }

    try {
      const payload = {
        trackingNumber: newShipment.trackingNumber,
        // Carrier is optional - Track123 auto-detects, Shippo determines from tracking number
        ...(newShipment.assignedTo && { assignedTo: newShipment.assignedTo }),
      };

      const response = await api.shipments.post(payload);

      console.log('Create shipment response:', {
        status: response.status,
        data: response.data,
        error: response.error,
      });

      if (response.data && response.data.success) {
        toast.success('Shipment created successfully');
        setNewShipment({ trackingNumber: '', assignedTo: '' });
        setShowCreateDialog(false);
        fetchShipments();
      } else {
        // Show user-friendly error messages
        const errorMessage =
          response.data?.error || response.error || 'Failed to create shipment';

        console.error('Shipment creation failed:', errorMessage);

        // Check for duplicate tracking number (409 Conflict)
        if (
          response.status === 409 ||
          errorMessage.includes('already exists')
        ) {
          toast.error('Duplicate Tracking Number', {
            description:
              'This tracking number already exists in the system. Each tracking number can only be added once.',
          });
        } else if (
          errorMessage.includes('not found in carrier system') ||
          errorMessage.includes('not yet active')
        ) {
          toast.error('Tracking Number Not Found', {
            description:
              'This tracking number was not found in the carrier system. It may be invalid or not yet active. Please verify the number and try again later.',
          });
        } else if (errorMessage.includes('Invalid tracking number')) {
          toast.error('Invalid Tracking Number', {
            description:
              "The tracking number you entered could not be found in the carrier's system. Please double-check the number and try again.",
          });
        } else if (errorMessage.includes('Unable to fetch tracking data')) {
          toast.error('Carrier Connection Failed', {
            description:
              "We couldn't connect to the shipping carrier to validate this tracking number. Please try again later.",
          });
        } else if (errorMessage.includes('Assigned user not found')) {
          toast.error('User Assignment Failed', {
            description:
              'The selected user could not be found. Please refresh the page and try again.',
          });
        } else if (
          errorMessage.includes('API is not configured') ||
          errorMessage.includes('API key is missing')
        ) {
          toast.error('Tracking Provider Not Configured', {
            description:
              'The tracking provider is not properly configured. Please contact your administrator.',
          });
        } else {
          toast.error('Creation Failed', {
            description: errorMessage,
          });
        }
      }
    } catch (error) {
      console.error('Error creating shipment:', error);

      if (error instanceof Error) {
        if (
          error.message.includes('fetch') ||
          error.message.includes('network')
        ) {
          toast.error('Connection Error', {
            description:
              'Unable to connect to the server. Please check your internet connection and try again.',
          });
        } else {
          toast.error('Unexpected Error', {
            description:
              'Something went wrong while creating the shipment. Please try again.',
          });
        }
      } else {
        toast.error('Creation Failed', {
          description: 'An unexpected error occurred. Please try again.',
        });
      }
    }
  };

  const handleDelete = async (shipmentId: string) => {
    if (!confirm('Are you sure you want to delete this shipment?')) {
      return;
    }

    const previousShipments = [...shipments];
    const updatedShipments = shipments.filter(
      (shipment) => shipment.id !== shipmentId
    );
    setShipments(updatedShipments);
    setStats(calculateStatsFromShipments(updatedShipments));

    if (selectedShipment?.id === shipmentId) {
      setSelectedShipment(null);
      setSheetOpen(false);
    }

    try {
      const response = await api.shipments({ id: shipmentId }).delete();

      if (response.data && response.data.success) {
        toast.success('Shipment deleted successfully');
      } else {
        setShipments(previousShipments);
        setStats(calculateStatsFromShipments(previousShipments));

        const errorMessage =
          response.data?.error || 'Failed to delete shipment';

        if (errorMessage.includes('not found')) {
          toast.error('Shipment Not Found', {
            description:
              "This shipment could not be found or you don't have permission to delete it.",
          });
        } else if (errorMessage.includes('Only admins')) {
          toast.error('Permission Denied', {
            description:
              "You don't have permission to delete shipments. Contact an administrator.",
          });
        } else {
          toast.error('Delete Failed', {
            description: errorMessage,
          });
        }
      }
    } catch (error) {
      setShipments(previousShipments);
      setStats(calculateStatsFromShipments(previousShipments));
      console.error('Error deleting shipment:', error);

      toast.error('Connection Error', {
        description:
          'Unable to connect to the server. Please check your connection and try again.',
      });
    }
  };

  const formatAddress = (address?: Address) => {
    if (!address) return '—';
    const parts = [address.city, address.state, address.country].filter(
      Boolean
    );
    return parts.join(', ') || '—';
  };

  return (
    <>
      {/* Header */}
      <div className='flex items-center justify-between px-4 lg:px-6'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>Shipments</h1>
          <p className='text-muted-foreground'>
            Manage and track your shipments
          </p>
        </div>
        <div>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button size='sm'>
                <IconPlus className='mr-2 h-4 w-4' />
                Add Shipment
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Shipment</DialogTitle>
                <DialogDescription>
                  Add a new shipment to track its progress. The carrier will be
                  automatically detected from the tracking number.
                </DialogDescription>
              </DialogHeader>
              <div className='space-y-4'>
                <div className='space-y-2'>
                  <Label htmlFor='tracking-number'>Tracking Number *</Label>
                  <Input
                    id='tracking-number'
                    placeholder='Enter tracking number (e.g., 1Z999AA10123456784)'
                    value={newShipment.trackingNumber}
                    onChange={(e) =>
                      setNewShipment({
                        ...newShipment,
                        trackingNumber: e.target.value,
                      })
                    }
                  />
                  <p className='text-xs text-muted-foreground'>
                    The carrier will be automatically detected from the tracking
                    number format
                  </p>
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='assigned-to'>Assign To</Label>
                  <Select
                    value={newShipment.assignedTo}
                    onValueChange={(value) =>
                      setNewShipment({ ...newShipment, assignedTo: value })
                    }>
                    <SelectTrigger>
                      <SelectValue placeholder='Select user (optional)' />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name} ({user.role})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant='outline'
                  onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateShipment}>Create Shipment</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats Cards */}
      <div className='*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4'>
        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Total Shipments</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : stats?.overview?.totalShipments || 0}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />+{stats?.overview?.totalShipments || 0}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Total shipments in system <IconTruck className='size-4' />
            </div>
            <div className='text-muted-foreground'>
              All shipments across all statuses
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Delivered</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : stats?.overview?.deliveredShipments || 0}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />
                {stats?.overview?.deliveredShipments || 0}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Successfully delivered <IconPackage className='size-4' />
            </div>
            <div className='text-muted-foreground'>Completed deliveries</div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Delivery Rate</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : `${stats?.overview?.deliveryRate || 0}%`}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                {(stats?.overview?.deliveryRate || 0) > 90 ? (
                  <IconTrendingUp />
                ) : (
                  <IconTrendingDown />
                )}
                {stats?.overview?.deliveryRate || 0}%
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              {(stats?.overview?.deliveryRate || 0) > 90
                ? 'Excellent'
                : 'Needs improvement'}{' '}
              performance{' '}
              {(stats?.overview?.deliveryRate || 0) > 90 ? (
                <IconTrendingUp className='size-4' />
              ) : (
                <IconTrendingDown className='size-4' />
              )}
            </div>
            <div className='text-muted-foreground'>
              {(stats?.overview?.deliveryRate || 0) > 90
                ? 'Meeting targets'
                : 'Focus on delivery'}
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>In Transit</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : stats?.overview?.inTransitShipments || 0}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />
                Active
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Currently shipping <IconTruck className='size-4' />
            </div>
            <div className='text-muted-foreground'>Shipments in transit</div>
          </CardFooter>
        </Card>
      </div>

      {/* Shipments Table */}
      <div className='px-4 lg:px-6'>
        {(() => {
          const { tableComponent, table } = ShipmentsTable({
            shipments,
            loading,
            onShipmentClick: handleShipmentClick,
            onViewTracking: handleViewTracking,
            onRetrack: handleRetrack,
            onDelete: handleDelete,
          });

          return (
            <div className='space-y-4'>
              <Card>
                <CardContent className='p-6'>{tableComponent}</CardContent>
              </Card>
              <DataTablePagination table={table} />
            </div>
          );
        })()}
      </div>

      {/* Shipment Detail Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className='w-[400px] sm:w-[600px] lg:w-[700px]'>
          <SheetHeader className='px-6 py-4'>
            <SheetTitle>Shipment Details</SheetTitle>
            <SheetDescription>
              View and manage shipment information
            </SheetDescription>
          </SheetHeader>

          {selectedShipment && (
            <div className='px-6 pb-6'>
              {/* Status Section */}
              <div className='mb-6 p-4 bg-muted/30 rounded-lg'>
                <div className='flex items-center justify-between'>
                  <div className='flex items-center space-x-2'>
                    <IconTruck className='h-5 w-5 text-muted-foreground' />
                    <span className='font-medium'>Status</span>
                  </div>
                  <Badge
                    className={getStatusBadgeColor(selectedShipment.status)}>
                    {selectedShipment.status.replace('_', ' ')}
                  </Badge>
                </div>
              </div>

              {/* Main Information Grid */}
              <div className='grid grid-cols-1 md:grid-cols-2 gap-6 mb-6'>
                {/* Left Column */}
                <div className='space-y-4'>
                  {/* Tracking Number */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconTruck className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>
                        Tracking Number
                      </span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md font-mono'>
                      {selectedShipment.trackingNumber}
                    </p>
                  </div>

                  {/* Whitelabel Code */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconPackage className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>
                        Whitelabel Code
                      </span>
                    </div>
                    <code className='text-sm bg-muted px-3 py-2 rounded block'>
                      {selectedShipment.whitelabelCode}
                    </code>
                  </div>

                  {/* Origin */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconMapPin className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Origin</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {formatAddress(selectedShipment.originAddress)}
                    </p>
                  </div>
                </div>

                {/* Right Column */}
                <div className='space-y-4'>
                  {/* Current Location */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconMapPin
                        className={`h-4 w-4 ${selectedShipment.status === 'in_transit' ? 'text-blue-600' : 'text-muted-foreground'}`}
                      />
                      <span className='font-medium text-sm'>
                        Current Location
                      </span>
                      {selectedShipment.status === 'in_transit' && (
                        <Badge
                          variant='outline'
                          className='text-xs bg-blue-50 text-blue-700 border-blue-200'>
                          In Transit
                        </Badge>
                      )}
                    </div>
                    <p
                      className={`text-sm text-foreground pl-6 p-3 rounded-md border ${
                        selectedShipment.status === 'in_transit'
                          ? 'bg-blue-50 border-blue-200'
                          : 'bg-muted/20 border-muted'
                      }`}>
                      {selectedShipment.currentLocation ||
                        'Location not available'}
                    </p>
                  </div>

                  {/* Destination */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconMapPin className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Destination</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {formatAddress(selectedShipment.destinationAddress)}
                    </p>
                  </div>

                  {/* Estimated Delivery */}
                  {selectedShipment.estimatedDelivery && (
                    <div className='space-y-2'>
                      <div className='flex items-center space-x-2'>
                        <IconCalendar className='h-4 w-4 text-green-600' />
                        <span className='font-medium text-sm'>
                          Est. Delivery
                        </span>
                      </div>
                      <p className='text-sm text-foreground pl-6 bg-green-50 p-3 rounded-md border border-green-200'>
                        {(() => {
                          const date = selectedShipment.estimatedDelivery;
                          if (!date) return 'Not available';

                          try {
                            return new Date(date).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                            });
                          } catch {
                            return 'Invalid date';
                          }
                        })()}
                      </p>
                    </div>
                  )}

                  {/* Created Date */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconCalendar className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Created</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {new Date(selectedShipment.createdAt).toLocaleDateString(
                        'en-US',
                        {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        }
                      )}
                    </p>
                  </div>

                  {/* Assigned To */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <IconUser className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Assigned To</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {selectedShipment.assignedUserName || 'Unassigned'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className='pt-4 border-t'>
                <Button
                  onClick={() => setSheetOpen(false)}
                  variant='outline'
                  className='w-full'>
                  Close
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
