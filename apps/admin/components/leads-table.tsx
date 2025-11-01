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
import { MoreHorizontal, Trash2, Eye, Mail, Phone, Globe } from 'lucide-react';

// Lead type based on actual schema
type Lead = {
  id: string;
  userId: string;
  destination: string;
  origin: string;
  weight: string | null;
  status: 'new' | 'contacted' | 'converted' | 'failed';
  notes: string | null;
  tenantId: string | null;
  assignedTo: string | null;
  isConverted: boolean;
  isArchived: boolean;
  isDeleted: boolean;
  convertedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // User information
  userName: string | null;
  userEmail: string | null;
  // Tenant information
  tenantName: string | null;
  tenantCode: string | null;
};

interface LeadsTableProps {
  leads: Lead[];
  loading?: boolean;
  onLeadClick?: (lead: Lead) => void;
  onStatusChange?: (leadId: string, status: Lead['status']) => void;
  onDelete?: (leadId: string) => void;
}

const getStatusColor = (status: Lead['status']) => {
  switch (status) {
    case 'new':
      return 'bg-blue-100 text-blue-800 hover:bg-blue-200';
    case 'contacted':
      return 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200';
    case 'converted':
      return 'bg-green-100 text-green-800 hover:bg-green-200';
    case 'failed':
      return 'bg-red-100 text-red-800 hover:bg-red-200';
    default:
      return 'bg-gray-100 text-gray-800 hover:bg-gray-200';
  }
};

export function LeadsTable({
  leads,
  loading = false,
  onLeadClick,
  onStatusChange,
  onDelete,
}: LeadsTableProps) {
  const columns: ColumnDef<Lead>[] = [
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
      accessorKey: 'destination',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Destination' />
      ),
    },
    {
      accessorKey: 'origin',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Origin' />
      ),
    },
    {
      accessorKey: 'weight',
      header: 'Weight',
      cell: ({ row }) => {
        const weight = row.getValue('weight') as string | null;
        return <div>{weight || '-'}</div>;
      },
    },
    {
      accessorKey: 'status',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Status' />
      ),
      cell: ({ row }) => {
        const status = row.getValue('status') as Lead['status'];
        return <Badge className={getStatusColor(status)}>{status}</Badge>;
      },
    },
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Created' />
      ),
      cell: ({ row }) => {
        const date = row.getValue('createdAt') as Date;
        return <div>{new Date(date).toLocaleDateString()}</div>;
      },
    },
    {
      id: 'contactDetails',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Contact Details' />
      ),
      cell: ({ row }) => {
        const lead = row.original;
        // For now, showing user contact info. Later can be enhanced with lead-specific contact fields
        return (
          <div className='flex flex-col space-y-1 min-w-[200px]'>
            {lead.userEmail ? (
              <div className='flex items-center space-x-2'>
                <Mail className='h-3 w-3 text-muted-foreground' />
                <span className='text-xs font-mono truncate'>
                  {lead.userEmail}
                </span>
              </div>
            ) : (
              <div className='flex items-center space-x-2'>
                <Mail className='h-3 w-3 text-muted-foreground' />
                <span className='text-xs text-muted-foreground'>No email</span>
              </div>
            )}
            {/* Placeholder for phone - can be added when phone field is available */}
            <div className='flex items-center space-x-2'>
              <Phone className='h-3 w-3 text-muted-foreground' />
              <span className='text-xs text-muted-foreground'>
                Not available
              </span>
            </div>
          </div>
        );
      },
      enableSorting: false,
    },
    {
      accessorKey: 'userName',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title='Created By' />
      ),
      cell: ({ row }) => {
        const userName = row.getValue('userName') as string | null;
        const lead = row.original;
        return (
          <div className='flex flex-col space-y-1'>
            <span className='font-medium text-sm'>
              {userName || 'Unknown User'}
            </span>
            {lead.tenantName ? (
              <div className='flex items-center space-x-2'>
                <Globe className='h-3 w-3 text-muted-foreground' />
                <span className='text-xs text-muted-foreground'>
                  {lead.tenantName}
                  {lead.tenantCode && ` (${lead.tenantCode})`}
                </span>
              </div>
            ) : (
              <div className='flex items-center space-x-2'>
                <Globe className='h-3 w-3 text-muted-foreground' />
                <span className='text-xs text-muted-foreground'>
                  No country
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const lead = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='ghost' className='h-8 w-8 p-0'>
                <span className='sr-only'>Open menu</span>
                <MoreHorizontal className='h-4 w-4' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => onLeadClick?.(lead)}>
                <Eye className='mr-2 h-4 w-4' />
                View Details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onStatusChange?.(lead.id, 'contacted')}>
                Mark as Contacted
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onStatusChange?.(lead.id, 'converted')}>
                Mark as Converted
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onStatusChange?.(lead.id, 'failed')}>
                Mark as Failed
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete?.(lead.id)}
                className='text-red-600 focus:text-red-600'>
                <Trash2 className='mr-2 h-4 w-4' />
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
    data: leads,
  });

  return {
    tableComponent: (
      <DataTable
        columns={columns}
        data={leads}
        loading={loading}
        searchKey='destination'
        searchPlaceholder='Search by destination...'
        showPagination={false}
      />
    ),
    table,
  };
}
