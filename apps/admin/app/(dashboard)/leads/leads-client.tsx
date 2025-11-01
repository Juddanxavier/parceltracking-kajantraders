/** @format */

'use client';

import { useState, useEffect } from 'react';
import { LeadsTable } from '../../../components/leads-table';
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
  BarChart3,
  MapPin,
  Package,
  User,
  Calendar,
  FileText,
  CheckCircle,
} from 'lucide-react';
import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react';

import { toast } from '@workspace/ui';
import { api } from '@workspace/api-client';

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

type LeadStats = {
  overview: {
    totalLeads: number;
    activeLeads: number;
    archivedLeads: number;
    convertedLeads: number;
    conversionRate: number;
    recentLeads: number;
  };
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
  archivedBreakdown: Array<{
    isArchived: boolean;
    count: number;
  }>;
};

export function LeadsPageClient() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<LeadStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Helper function to calculate stats from current leads data
  const calculateStatsFromLeads = (leadsData: Lead[]): LeadStats => {
    const totalLeads = leadsData.length;
    // Active leads are those that are not archived, not deleted, and not converted
    const activeLeads = leadsData.filter(
      (lead) => !lead.isArchived && !lead.isDeleted && !lead.isConverted
    ).length;
    const archivedLeads = leadsData.filter((lead) => lead.isArchived).length;
    const convertedLeads = leadsData.filter((lead) => lead.isConverted).length;
    const conversionRate =
      totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;
    const recentLeads = leadsData.filter((lead) => {
      const leadDate = new Date(lead.createdAt);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return leadDate >= weekAgo;
    }).length;

    const statusBreakdown = ['new', 'contacted', 'converted', 'failed'].map(
      (status) => ({
        status,
        count: leadsData.filter((lead) => lead.status === status).length,
      })
    );

    const archivedBreakdown = [
      { isArchived: true, count: archivedLeads },
      { isArchived: false, count: totalLeads - archivedLeads },
    ];

    return {
      overview: {
        totalLeads,
        activeLeads,
        archivedLeads,
        convertedLeads,
        conversionRate,
        recentLeads,
      },
      statusBreakdown,
      archivedBreakdown,
    };
  };

  const fetchLeads = async () => {
    try {
      setLoading(true);
      console.log('Fetching leads...');

      // Add detailed debugging
      console.log(
        'API base URL:',
        typeof window !== 'undefined'
          ? `${window.location.origin}/api`
          : 'server-side'
      );

      const response = await api.leads.get();
      console.log('Leads response status:', response.status);
      console.log('Leads response data:', response.data);
      console.log('Leads response error:', response.error);

      if (response.data && response.data.success) {
        const leadsData = response.data.data as Lead[];
        console.log('Successfully fetched leads:', leadsData.length);
        setLeads(leadsData);
        // Update stats based on the new leads data
        setStats(calculateStatsFromLeads(leadsData));
        setStatsLoading(false);
      } else {
        console.error(
          'Failed to fetch leads - response not successful:',
          response
        );

        // Check if it's an auth error
        if (response.status === 401) {
          toast.error('Authentication required. Please log in.');
        } else if (response.status === 403) {
          toast.error('Access denied. Admin privileges required.');
        } else {
          toast.error(
            `Failed to fetch leads: ${response.data?.error || response.error || 'Unknown error'}`
          );
        }
      }
    } catch (error) {
      console.error('Error fetching leads:', error);

      // More detailed error handling
      if (error instanceof Error) {
        if (error.message.includes('fetch')) {
          toast.error('Network error: Unable to connect to API server');
        } else {
          toast.error(`Error: ${error.message}`);
        }
      } else {
        toast.error('Failed to fetch leads - unknown error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
    // fetchStats is no longer needed as stats are calculated from leads data
  }, []);

  const handleLeadClick = (lead: Lead) => {
    setSelectedLead(lead);
    setSheetOpen(true);
    console.log('Lead clicked:', lead);
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'new':
        return 'bg-blue-100 text-blue-800';
      case 'contacted':
        return 'bg-yellow-100 text-yellow-800';
      case 'converted':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleStatusChange = async (leadId: string, status: Lead['status']) => {
    // Optimistic update - update UI immediately
    const previousLeads = [...leads];
    const updatedLeads = leads.map((lead) =>
      lead.id === leadId
        ? {
            ...lead,
            status,
            isConverted: status === 'converted',
            convertedAt:
              status === 'converted' ? lead.convertedAt || new Date() : null,
            updatedAt: new Date(),
          }
        : lead
    );
    setLeads(updatedLeads);
    // Update stats based on the new leads data
    setStats(calculateStatsFromLeads(updatedLeads));

    // Update selected lead if it's the one being changed
    if (selectedLead?.id === leadId) {
      setSelectedLead((prev) =>
        prev
          ? {
              ...prev,
              status,
              isConverted: status === 'converted',
              convertedAt:
                status === 'converted' ? prev.convertedAt || new Date() : null,
              updatedAt: new Date(),
            }
          : null
      );
    }

    try {
      const response = await api.leads({ id: leadId }).status.patch({ status });

      if (response.data && response.data.success) {
        toast.success(`Lead status updated to ${status}`);
        // Stats are already updated optimistically above
      } else {
        // Revert optimistic update on failure
        setLeads(previousLeads);
        setStats(calculateStatsFromLeads(previousLeads));
        if (selectedLead?.id === leadId) {
          setSelectedLead(
            previousLeads.find((lead) => lead.id === leadId) || null
          );
        }

        toast.error('Failed to update lead status');
      }
    } catch (error) {
      // Revert optimistic update on error
      setLeads(previousLeads);
      setStats(calculateStatsFromLeads(previousLeads));
      if (selectedLead?.id === leadId) {
        setSelectedLead(
          previousLeads.find((lead) => lead.id === leadId) || null
        );
      }

      console.error('Error updating lead status:', error);
      toast.error('Failed to update lead status');
    }
  };

  const handleDelete = async (leadId: string) => {
    if (
      !confirm(
        'Are you sure you want to delete this lead? This action cannot be undone.'
      )
    ) {
      return;
    }

    // Optimistic update - remove from UI immediately
    const previousLeads = [...leads];
    const updatedLeads = leads.filter((lead) => lead.id !== leadId);
    setLeads(updatedLeads);
    // Update stats based on the new leads data
    setStats(calculateStatsFromLeads(updatedLeads));

    // Close sheet if the deleted lead is currently selected
    if (selectedLead?.id === leadId) {
      setSelectedLead(null);
      setSheetOpen(false);
    }

    try {
      const response = await api.leads({ id: leadId }).delete();

      if (response.data && response.data.success) {
        toast.success('Lead deleted successfully');
        // Stats are already updated optimistically above
      } else {
        // Revert optimistic update on failure
        setLeads(previousLeads);
        setStats(calculateStatsFromLeads(previousLeads));
        toast.error('Failed to delete lead');
      }
    } catch (error) {
      // Revert optimistic update on error
      setLeads(previousLeads);
      setStats(calculateStatsFromLeads(previousLeads));
      console.error('Error deleting lead:', error);
      toast.error('Failed to delete lead');
    }
  };

  return (
    <>
      {/* Header */}
      <div className='flex items-center justify-between px-4 lg:px-6'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>Leads</h1>
          <p className='text-muted-foreground'>Manage and track your leads</p>
        </div>
        <div className='flex gap-2'>
          <Button
            onClick={async () => {
              try {
                const response = await fetch('/api/test');
                const data = await response.json();
                console.log('API Test:', data);
                toast.success('API connection working!');
              } catch (error) {
                console.error('API Test failed:', error);
                toast.error('API connection failed');
              }
            }}
            variant='outline'
            size='sm'>
            Test API
          </Button>
          <Button
            onClick={async () => {
              try {
                const response = await fetch('/api/leads/test');
                const data = await response.json();
                console.log('Leads Test:', data);
                toast.success(`Leads test: ${data.count} leads found`);
              } catch (error) {
                console.error('Leads Test failed:', error);
                toast.error('Leads test failed');
              }
            }}
            variant='outline'
            size='sm'>
            Test Leads
          </Button>
          <Button onClick={fetchLeads} variant='outline' size='sm'>
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className='*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4'>
        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Total Leads</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : stats?.overview?.totalLeads || 0}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />+{stats?.overview?.totalLeads || 0}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Total leads in system <BarChart3 className='size-4' />
            </div>
            <div className='text-muted-foreground'>
              All leads across all statuses
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Converted Leads</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : stats?.overview?.convertedLeads || 0}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />
                {stats?.overview?.convertedLeads || 0}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Successfully converted <IconTrendingUp className='size-4' />
            </div>
            <div className='text-muted-foreground'>
              Leads that became customers
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Conversion Rate</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading
                ? '...'
                : `${stats?.overview?.conversionRate || 0}%`}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                {(stats?.overview?.conversionRate || 0) > 25 ? (
                  <IconTrendingUp />
                ) : (
                  <IconTrendingDown />
                )}
                {stats?.overview?.conversionRate || 0}%
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              {(stats?.overview?.conversionRate || 0) > 25
                ? 'Strong'
                : 'Needs improvement'}{' '}
              performance{' '}
              {(stats?.overview?.conversionRate || 0) > 25 ? (
                <IconTrendingUp className='size-4' />
              ) : (
                <IconTrendingDown className='size-4' />
              )}
            </div>
            <div className='text-muted-foreground'>
              {(stats?.overview?.conversionRate || 0) > 25
                ? 'Exceeds targets'
                : 'Focus on conversion'}
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Active Pipeline</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {statsLoading ? '...' : stats?.overview?.activeLeads || 0}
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
              Leads in progress <IconTrendingUp className='size-4' />
            </div>
            <div className='text-muted-foreground'>New and contacted leads</div>
          </CardFooter>
        </Card>
      </div>

      {/* Leads Table */}
      <div className='px-4 lg:px-6'>
        {(() => {
          const { tableComponent, table } = LeadsTable({
            leads,
            loading,
            onLeadClick: handleLeadClick,
            onStatusChange: handleStatusChange,
            onDelete: handleDelete,
          });

          return (
            <div className='space-y-4'>
              <Card>
                <CardContent className='p-6'>{tableComponent}</CardContent>
              </Card>
              {/* Pagination outside the card */}
              <DataTablePagination table={table} />
            </div>
          );
        })()}
      </div>

      {/* Lead Detail Sheet */}
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className='w-[400px] sm:w-[600px] lg:w-[700px]'>
          <SheetHeader className='px-6 py-4'>
            <SheetTitle>Lead Details</SheetTitle>
            <SheetDescription>
              View and manage lead information
            </SheetDescription>
          </SheetHeader>

          {selectedLead && (
            <div className='px-6 pb-6'>
              {/* Status Section */}
              <div className='mb-6 p-4 bg-muted/30 rounded-lg'>
                <div className='flex items-center justify-between'>
                  <div className='flex items-center space-x-2'>
                    <CheckCircle className='h-5 w-5 text-muted-foreground' />
                    <span className='font-medium'>Status</span>
                  </div>
                  <Badge className={getStatusBadgeColor(selectedLead.status)}>
                    {selectedLead.status}
                  </Badge>
                </div>
              </div>

              {/* Main Information Grid */}
              <div className='grid grid-cols-1 md:grid-cols-2 gap-6 mb-6'>
                {/* Left Column */}
                <div className='space-y-4'>
                  {/* Destination */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <MapPin className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Destination</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {selectedLead.destination}
                    </p>
                  </div>

                  {/* Origin */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <MapPin className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Origin</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {selectedLead.origin}
                    </p>
                  </div>

                  {/* Weight */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <Package className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Weight</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {selectedLead.weight || 'Not specified'}
                    </p>
                  </div>
                </div>

                {/* Right Column */}
                <div className='space-y-4'>
                  {/* Created Date */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <Calendar className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Created</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md'>
                      {new Date(selectedLead.createdAt).toLocaleDateString(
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

                  {/* Conversion Info */}
                  {selectedLead.isConverted && selectedLead.convertedAt && (
                    <div className='space-y-2'>
                      <div className='flex items-center space-x-2'>
                        <CheckCircle className='h-4 w-4 text-green-600' />
                        <span className='font-medium text-sm text-green-600'>
                          Converted
                        </span>
                      </div>
                      <div className='pl-6 bg-green-50 dark:bg-green-950/20 p-3 rounded-md border border-green-200 dark:border-green-800'>
                        <p className='text-sm text-green-700 dark:text-green-300'>
                          {new Date(
                            selectedLead.convertedAt
                          ).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className='text-xs text-green-600 dark:text-green-400 mt-1 italic'>
                          Will be automatically archived after 30 days
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Lead ID */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <FileText className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Lead ID</span>
                    </div>
                    <p className='text-sm text-foreground pl-6 bg-muted/20 p-3 rounded-md font-mono'>
                      {selectedLead.id}
                    </p>
                  </div>

                  {/* Created By */}
                  <div className='space-y-2'>
                    <div className='flex items-center space-x-2'>
                      <User className='h-4 w-4 text-muted-foreground' />
                      <span className='font-medium text-sm'>Created By</span>
                    </div>
                    <div className='pl-6 bg-muted/20 p-3 rounded-md'>
                      <p className='text-sm text-foreground font-medium'>
                        {selectedLead.userName || 'Unknown User'}
                      </p>
                      {selectedLead.userEmail && (
                        <p className='text-xs text-muted-foreground mt-1'>
                          {selectedLead.userEmail}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Notes Section (Full Width) */}
              {selectedLead.notes && (
                <div className='mb-6'>
                  <div className='flex items-center space-x-2 mb-3'>
                    <FileText className='h-4 w-4 text-muted-foreground' />
                    <span className='font-medium text-sm'>Notes</span>
                  </div>
                  <div className='bg-muted/20 p-4 rounded-md border-l-4 border-primary/20'>
                    <p className='text-sm text-foreground whitespace-pre-wrap'>
                      {selectedLead.notes}
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className='grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t'>
                <Button
                  onClick={() => {
                    handleStatusChange(selectedLead.id, 'contacted');
                    setSheetOpen(false);
                  }}
                  disabled={
                    selectedLead.status === 'contacted' ||
                    selectedLead.status === 'converted'
                  }
                  variant='outline'
                  className='w-full'>
                  Mark as Contacted
                </Button>
                <Button
                  onClick={() => {
                    handleStatusChange(selectedLead.id, 'converted');
                    setSheetOpen(false);
                  }}
                  disabled={selectedLead.status === 'converted'}
                  className='w-full'>
                  Mark as Converted
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
