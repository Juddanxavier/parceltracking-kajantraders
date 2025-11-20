/** @format */

'use client';

import { ColumnDef } from '@tanstack/react-table';
import {
  DataTable,
  DataTableColumnHeader,
  useDataTable,
  Checkbox,
} from '@workspace/ui';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import {
  IconDots,
  IconEye,
  IconMapPin,
  IconTrash,
  IconRoute,
  IconRefresh,
} from '@tabler/icons-react';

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

interface ShipmentsTableProps {
  shipments: Shipment[];
  loading?: boolean;
  onShipmentClick?: (shipment: Shipment) => void;
  onViewTracking?: (shipmentId: string) => void;
  onRetrack?: (shipmentId: string) => void;
  onDelete?: (shipmentId: string) => void;
}

const getStatusColor = (status?: string) => {
  if (!status) return 'bg-gray-100 text-gray-800';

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

const getCarrierColor = (carrier?: string) => {
  if (!carrier) return 'bg-gray-100 text-gray-800';

  switch (carrier) {
    case 'fedex':
      return 'bg-purple-100 text-purple-800';
    case 'ups':
      return 'bg-amber-100 text-amber-800';
    case 'usps':
      return 'bg-blue-100 text-blue-800';
    case 'dhl':
      return 'bg-red-100 text-red-800';
    case 'china_post':
      return 'bg-green-100 text-green-800';
    case 'sf_express':
      return 'bg-indigo-100 text-indigo-800';
    case 'yunexpress':
      return 'bg-pink-100 text-pink-800';
    case '4px':
      return 'bg-cyan-100 text-cyan-800';
    case 'yanwen':
      return 'bg-teal-100 text-teal-800';
    case 'other':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

export function ShipmentsTable({
  shipments,
  loading = false,
  onShipmentClick,
  onViewTracking,
  onRetrack,
  onDelete,
}: ShipmentsTableProps) {
  const columns: ColumnDef<Shipment>[] = [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && 'indeterminate')
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label='Select all'
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label='Select row'
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      id: 'searchableContent',
      accessorFn: (row) => `${row.trackingNumber} ${row.whitelabelCode}`,
      header: () => null,
      cell: () => null,
      enableColumnFilter: true,
      enableGlobalFilter: true,
    },
    {
      accessorKey: 'trackingNumber',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Tracking Number' />
      ),
      cell: ({ row }) => {
        return (
          <div className='font-medium'>{row.getValue('trackingNumber')}</div>
        );
      },
    },
    {
      accessorKey: 'whitelabelCode',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Code' />
      ),
      cell: ({ row }) => {
        const code = row.getValue('whitelabelCode') as string;
        return (
          <code className='text-sm bg-muted px-2 py-1 rounded'>{code}</code>
        );
      },
    },
    {
      accessorKey: 'carrier',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Carrier' />
      ),
      cell: ({ row }) => {
        const carrier = row.getValue('carrier') as string;
        return (
          <Badge variant='outline' className={getCarrierColor(carrier)}>
            {carrier?.toUpperCase()}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'status',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Status' />
      ),
      cell: ({ row }) => {
        const status = row.getValue('status') as string;
        return (
          <Badge variant='outline' className={getStatusColor(status)}>
            {status?.replace('_', ' ')}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'currentLocation',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Current Location' />
      ),
      cell: ({ row }) => {
        const currentLocation = row.getValue('currentLocation') as string;

        if (!currentLocation) {
          return <div className='text-sm text-muted-foreground'>—</div>;
        }

        return (
          <div className='flex items-center space-x-1'>
            <IconMapPin className='h-3 w-3 text-blue-600' />
            <span className='text-sm font-medium'>{currentLocation}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'assignedUserName',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Assigned To' />
      ),
      cell: ({ row }) => {
        const assignedUser = row.getValue('assignedUserName') as string;
        return <div className='text-sm'>{assignedUser || 'Unassigned'}</div>;
      },
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const shipment = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='ghost' className='h-8 w-8 p-0'>
                <span className='sr-only'>Open menu</span>
                <IconDots className='h-4 w-4' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onShipmentClick?.(shipment)}>
                <IconEye className='mr-2 h-4 w-4' />
                View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onViewTracking?.(shipment.id)}>
                <IconRoute className='mr-2 h-4 w-4' />
                View Tracking
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onRetrack?.(shipment.id)}>
                <IconRefresh className='mr-2 h-4 w-4' />
                Refresh Tracking
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete?.(shipment.id)}
                className='text-red-600 focus:text-red-600'>
                <IconTrash className='mr-2 h-4 w-4' />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const table = useDataTable({
    columns,
    data: shipments,
  });

  return {
    tableComponent: (
      <DataTable
        columns={columns}
        data={shipments}
        loading={loading}
        searchKey='searchableContent'
        searchPlaceholder='Search by tracking number or whitelabel code...'
        showPagination={false}
      />
    ),
    table,
  };
}
