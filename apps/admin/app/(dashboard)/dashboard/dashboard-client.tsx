/** @format */

'use client';

import { useState, useEffect } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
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
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@workspace/ui/components/chart';
import {
  IconTrendingUp,
  IconTrendingDown,
  IconTruck,
  IconPackage,
  IconListDetails,
  IconMapPin,
} from '@tabler/icons-react';
import { api } from '@workspace/api-client';

// Chart configurations following shadcn patterns
const chartConfig = {
  shipments: {
    label: 'Shipments',
    color: 'var(--chart-1)',
  },
  leads: {
    label: 'Leads',
    color: 'var(--chart-2)',
  },
  pending: {
    label: 'Pending',
    color: 'var(--chart-3)',
  },
  in_transit: {
    label: 'In Transit',
    color: 'var(--chart-1)',
  },
  delivered: {
    label: 'Delivered',
    color: 'var(--chart-4)',
  },
  exception: {
    label: 'Exception',
    color: 'var(--chart-5)',
  },
  cancelled: {
    label: 'Cancelled',
    color: 'var(--muted-foreground)',
  },
  fedex: {
    label: 'FedEx',
    color: 'var(--chart-1)',
  },
  ups: {
    label: 'UPS',
    color: 'var(--chart-2)',
  },
  usps: {
    label: 'USPS',
    color: 'var(--chart-3)',
  },
  dhl: {
    label: 'DHL',
    color: 'var(--chart-4)',
  },
  china_post: {
    label: 'China Post',
    color: 'var(--chart-5)',
  },
  other: {
    label: 'Other',
    color: 'var(--muted-foreground)',
  },
} satisfies ChartConfig;

interface DashboardStats {
  overview: {
    totalShipments: number;
    totalLeads: number;
    activeShipments: number;
    deliveredShipments: number;
    deliveryRate: number;
    recentShipments: number;
    recentLeads: number;
  };
  statusBreakdown: Array<{
    status: string;
    count: number;
    fill: string;
  }>;
  carrierBreakdown: Array<{
    carrier: string;
    count: number;
    fill: string;
  }>;
  timeSeriesData: Array<{
    date: string;
    shipments: number;
    leads: number;
  }>;
}

export function DashboardClient() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch shipments and leads data
      const [shipmentsResponse, leadsResponse] = await Promise.all([
        api.shipments.get(),
        api.leads.get(),
      ]);

      if (shipmentsResponse.data?.success && leadsResponse.data?.success) {
        const shipments = shipmentsResponse.data.data || [];
        const leads = leadsResponse.data.data || [];

        // Calculate overview stats
        const totalShipments = shipments.length;
        const totalLeads = leads.length;
        const activeShipments = shipments.filter(
          (s: any) => s.status === 'pending' || s.status === 'in_transit'
        ).length;
        const deliveredShipments = shipments.filter(
          (s: any) => s.status === 'delivered'
        ).length;
        const deliveryRate =
          totalShipments > 0
            ? Math.round((deliveredShipments / totalShipments) * 100)
            : 0;

        // Recent items (last 7 days)
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);

        const recentShipments = shipments.filter(
          (s: any) => new Date(s.createdAt) >= weekAgo
        ).length;

        const recentLeads = leads.filter(
          (l: any) => new Date(l.createdAt) >= weekAgo
        ).length;

        // Status breakdown
        const statusCounts = shipments.reduce((acc: any, shipment: any) => {
          acc[shipment.status] = (acc[shipment.status] || 0) + 1;
          return acc;
        }, {});

        const statusBreakdown = Object.entries(statusCounts).map(
          ([status, count]) => ({
            status,
            count: count as number,
            fill: `var(--color-${status})`,
          })
        );

        // Carrier breakdown
        const carrierCounts = shipments.reduce((acc: any, shipment: any) => {
          acc[shipment.carrier] = (acc[shipment.carrier] || 0) + 1;
          return acc;
        }, {});

        const carrierBreakdown = Object.entries(carrierCounts).map(
          ([carrier, count]) => ({
            carrier,
            count: count as number,
            fill: `var(--color-${carrier})`,
          })
        );

        // Time series data (last 30 days)
        const timeSeriesData = [];
        for (let i = 29; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);
          const dateStr = date.toISOString().split('T')[0];

          const dayShipments = shipments.filter((s: any) => {
            const createdDate = new Date(s.createdAt)
              .toISOString()
              .split('T')[0];
            return createdDate === dateStr;
          }).length;

          const dayLeads = leads.filter((l: any) => {
            const createdDate = new Date(l.createdAt)
              .toISOString()
              .split('T')[0];
            return createdDate === dateStr;
          }).length;

          timeSeriesData.push({
            date: date.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            }),
            fullDate: date.toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            }),
            shipments: dayShipments,
            leads: dayLeads,
          });
        }

        setStats({
          overview: {
            totalShipments,
            totalLeads,
            activeShipments,
            deliveredShipments,
            deliveryRate,
            recentShipments,
            recentLeads,
          },
          statusBreakdown,
          carrierBreakdown,
          timeSeriesData,
        });
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className='space-y-6'>
        <div className='grid grid-cols-1 gap-4 @xl/main:grid-cols-2 @5xl/main:grid-cols-4'>
          {[...Array(4)].map((_, i) => (
            <Card key={i} className='animate-pulse'>
              <CardHeader className='space-y-2'>
                <div className='h-4 bg-muted rounded w-1/2'></div>
                <div className='h-8 bg-muted rounded w-3/4'></div>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className='flex items-center justify-center h-64'>
        <p className='text-muted-foreground'>Failed to load dashboard data</p>
      </div>
    );
  }

  return (
    <>
      {/* Page Header */}
      <div className='flex items-center justify-between px-4 lg:px-6'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight'>Dashboard</h1>
          <p className='text-muted-foreground'>
            Overview of your shipments and leads
          </p>
        </div>
      </div>

      {/* Overview Stats Cards */}
      <div className='*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4'>
        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Total Shipments</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {stats.overview.totalShipments}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />+{stats.overview.recentShipments} this week
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              All shipments <IconTruck className='size-4' />
            </div>
            <div className='text-muted-foreground'>
              {stats.overview.activeShipments} currently active
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Total Leads</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {stats.overview.totalLeads}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                <IconTrendingUp />+{stats.overview.recentLeads} this week
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Lead pipeline <IconListDetails className='size-4' />
            </div>
            <div className='text-muted-foreground'>Potential customers</div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Delivery Rate</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {stats.overview.deliveryRate}%
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                {stats.overview.deliveryRate > 90 ? (
                  <IconTrendingUp />
                ) : (
                  <IconTrendingDown />
                )}
                {stats.overview.deliveryRate > 90
                  ? 'Excellent'
                  : 'Needs improvement'}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              Success rate <IconPackage className='size-4' />
            </div>
            <div className='text-muted-foreground'>
              {stats.overview.deliveredShipments} delivered
            </div>
          </CardFooter>
        </Card>

        <Card className='@container/card'>
          <CardHeader>
            <CardDescription>Active Shipments</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {stats.overview.activeShipments}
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
            <div className='text-muted-foreground'>Pending + In Transit</div>
          </CardFooter>
        </Card>
      </div>

      {/* Charts Row */}
      <div className='px-4 lg:px-6'>
        <div className='grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3'>
          {/* Time Series Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Activity Over Time</CardTitle>
              <CardDescription>
                Shipments and leads created in the last 30 days
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig}>
                <AreaChart
                  accessibilityLayer
                  data={stats.timeSeriesData}
                  margin={{
                    left: 12,
                    right: 12,
                  }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey='date'
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickFormatter={(value) => {
                      // Format date to show month and day
                      const parts = value.split(' ');
                      return parts.length >= 2
                        ? `${parts[0]} ${parts[1]}`
                        : value;
                    }}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        labelFormatter={(value, payload) => {
                          // Show full date in tooltip
                          if (
                            payload &&
                            payload[0] &&
                            payload[0].payload.fullDate
                          ) {
                            return payload[0].payload.fullDate;
                          }
                          return value;
                        }}
                      />
                    }
                  />
                  <defs>
                    <linearGradient
                      id='fillShipments'
                      x1='0'
                      y1='0'
                      x2='0'
                      y2='1'>
                      <stop
                        offset='5%'
                        stopColor='var(--color-shipments)'
                        stopOpacity={0.8}
                      />
                      <stop
                        offset='95%'
                        stopColor='var(--color-shipments)'
                        stopOpacity={0.1}
                      />
                    </linearGradient>
                    <linearGradient id='fillLeads' x1='0' y1='0' x2='0' y2='1'>
                      <stop
                        offset='5%'
                        stopColor='var(--color-leads)'
                        stopOpacity={0.8}
                      />
                      <stop
                        offset='95%'
                        stopColor='var(--color-leads)'
                        stopOpacity={0.1}
                      />
                    </linearGradient>
                  </defs>
                  <Area
                    dataKey='leads'
                    type='natural'
                    fill='url(#fillLeads)'
                    fillOpacity={0.4}
                    stroke='var(--color-leads)'
                    stackId='a'
                  />
                  <Area
                    dataKey='shipments'
                    type='natural'
                    fill='url(#fillShipments)'
                    fillOpacity={0.4}
                    stroke='var(--color-shipments)'
                    stackId='a'
                  />
                </AreaChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Shipment Status Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Shipment Status</CardTitle>
              <CardDescription>
                Distribution of shipment statuses
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig}>
                <BarChart
                  accessibilityLayer
                  data={stats.statusBreakdown}
                  margin={{
                    top: 20,
                  }}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey='status'
                    tickLine={false}
                    tickMargin={10}
                    axisLine={false}
                    tickFormatter={(value) => value.replace('_', ' ')}
                  />
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent hideLabel />}
                  />
                  <Bar dataKey='count' fill='var(--color-pending)' radius={8} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
          {/* Carrier Distribution - Compact */}
          <Card>
            <CardHeader className='pb-3'>
              <CardTitle className='text-base'>Carriers</CardTitle>
              <CardDescription className='text-sm'>
                Distribution by carrier
              </CardDescription>
            </CardHeader>
            <CardContent className='pb-4'>
              <div className='space-y-3'>
                {stats.carrierBreakdown.map((item) => (
                  <div
                    key={item.carrier}
                    className='flex items-center justify-between'>
                    <div className='flex items-center space-x-2'>
                      <div
                        className='w-3 h-3 rounded-sm'
                        style={{
                          backgroundColor: `var(--color-${item.carrier})`,
                        }}
                      />
                      <span className='text-sm font-medium capitalize'>
                        {item.carrier}
                      </span>
                    </div>
                    <div className='flex items-center space-x-2'>
                      <div className='w-16 bg-muted rounded-full h-2'>
                        <div
                          className='h-2 rounded-full transition-all duration-300'
                          style={{
                            backgroundColor: `var(--color-${item.carrier})`,
                            width: `${(item.count / Math.max(...stats.carrierBreakdown.map((c) => c.count))) * 100}%`,
                          }}
                        />
                      </div>
                      <span className='text-sm font-mono text-muted-foreground min-w-[2ch]'>
                        {item.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
