# Dashboard Redesign - Design Document

## Overview

This design document outlines the approach for redesigning the dashboard page to achieve visual and structural consistency with the shipments, leads, and settings pages. The redesign focuses on applying consistent layout patterns, spacing, and shadcn component usage while preserving all existing functionality.

## Architecture

### Current State Analysis

The current dashboard implementation has these characteristics:
- Uses a custom wrapper div with `flex flex-col gap-4 p-4 lg:gap-6 lg:p-6`
- Stats cards lack the gradient background styling used on other pages
- Charts are not consistently wrapped in Card components
- Page header structure differs from shipments/leads pages
- Missing the consistent padding classes (px-4 lg:px-6) used elsewhere

### Target State

The redesigned dashboard will:
- Match the exact layout structure of shipments and leads pages
- Apply consistent spacing and padding throughout
- Use the same Card styling patterns including gradient backgrounds
- Maintain all existing data fetching and chart functionality
- Preserve responsive behavior and loading states

## Components and Interfaces

### Page Structure

The dashboard will follow this component hierarchy:

```tsx
<AdminLayout>
  {/* Page Header Section */}
  <div className="flex items-center justify-between px-4 lg:px-6">
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      <p className="text-muted-foreground">Overview of your shipments and leads</p>
    </div>
  </div>

  {/* Stats Cards Section */}
  <div className="*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4">
    {/* Individual stat cards */}
  </div>

  {/* Charts Section */}
  <div className="px-4 lg:px-6">
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
      {/* Individual chart cards */}
    </div>
  </div>
</AdminLayout>
```

### Stats Card Pattern

Each stats card will use this structure (matching shipments/leads pages):

```tsx
<Card className="@container/card">
  <CardHeader>
    <CardDescription>Metric Name</CardDescription>
    <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
      {value}
    </CardTitle>
    <CardAction>
      <Badge variant="outline">
        <IconTrendingUp />
        {changeValue}
      </Badge>
    </CardAction>
  </CardHeader>
  <CardFooter className="flex-col items-start gap-1.5 text-sm">
    <div className="line-clamp-1 flex gap-2 font-medium">
      Description <Icon className="size-4" />
    </div>
    <div className="text-muted-foreground">
      Additional context
    </div>
  </CardFooter>
</Card>
```

### Chart Card Pattern

Charts will be wrapped in Card components:

```tsx
<Card>
  <CardHeader>
    <CardTitle>Chart Title</CardTitle>
    <CardDescription>Chart description</CardDescription>
  </CardHeader>
  <CardContent>
    <ChartContainer config={chartConfig}>
      {/* Chart component */}
    </ChartContainer>
  </CardContent>
</Card>
```

## Data Models

No changes to existing data models. The component will continue to use:

```typescript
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
    fullDate: string;
    shipments: number;
    leads: number;
  }>;
}
```

## Implementation Details

### File Changes

**apps/admin/app/(dashboard)/dashboard/page.tsx**
- Update the wrapper div structure to match shipments/leads pattern
- Change from `<div className='flex flex-col gap-4 p-4 lg:gap-6 lg:p-6'>` to separate sections with consistent padding

**apps/admin/app/(dashboard)/dashboard/dashboard-client.tsx**
- Restructure the component to use three main sections: header, stats, charts
- Apply gradient background classes to stats cards grid
- Add @container/card class to each Card component
- Ensure all charts are wrapped in Card with CardHeader and CardContent
- Update spacing between sections to use consistent gap values

### Specific Class Changes

1. **Remove** the outer wrapper: `<div className='flex flex-col gap-4 p-4 lg:gap-6 lg:p-6'>`

2. **Add** page header section:
```tsx
<div className='flex items-center justify-between px-4 lg:px-6'>
  <div>
    <h1 className='text-3xl font-bold tracking-tight'>Dashboard</h1>
    <p className='text-muted-foreground'>Overview of your shipments and leads</p>
  </div>
</div>
```

3. **Update** stats cards grid wrapper:
```tsx
<div className='*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4'>
```

4. **Add** @container/card to each Card:
```tsx
<Card className='@container/card'>
```

5. **Wrap** charts section:
```tsx
<div className='px-4 lg:px-6'>
  <div className='grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3'>
    {/* charts */}
  </div>
</div>
```

### Responsive Behavior

The redesign maintains responsive breakpoints:
- Mobile (default): Single column layout
- @xl/main: 2 columns for stats cards
- @5xl/main: 4 columns for stats cards
- lg: 2 columns for charts
- xl: 3 columns for charts

The @container/card query enables responsive typography within cards:
- Default: text-2xl for stat values
- @[250px]/card: text-3xl for stat values

## Error Handling

No changes to error handling. The component will continue to:
- Display loading skeletons during data fetch
- Show error message if data fetch fails
- Handle missing or null data gracefully

## Testing Strategy

### Visual Regression Testing
- Compare dashboard layout with shipments and leads pages
- Verify consistent spacing and padding across all sections
- Confirm gradient backgrounds render correctly on stats cards
- Check responsive behavior at all breakpoints

### Functional Testing
- Verify all stats display correct values
- Confirm charts render with correct data
- Test loading states display properly
- Ensure error states work as expected
- Validate responsive layout changes at different screen sizes

### Cross-browser Testing
- Test in Chrome, Firefox, Safari, and Edge
- Verify gradient backgrounds render consistently
- Check container queries work in all browsers

## Design Decisions and Rationales

### Decision 1: Match Exact Class Names
**Rationale:** Using the exact same class names as shipments/leads pages ensures pixel-perfect consistency and reduces the chance of subtle visual differences.

### Decision 2: Preserve All Existing Logic
**Rationale:** The redesign is purely visual. Keeping all data fetching, calculations, and chart configurations unchanged minimizes risk and testing burden.

### Decision 3: Use Container Queries
**Rationale:** The @container/card pattern enables responsive typography within cards regardless of grid layout, providing better flexibility.

### Decision 4: Three-Section Layout
**Rationale:** Separating header, stats, and charts into distinct sections with consistent padding creates clear visual hierarchy and matches the pattern used throughout the app.

### Decision 5: Gradient Backgrounds on Stats Cards
**Rationale:** The gradient backgrounds add subtle visual interest and help stats cards stand out from regular content cards, matching the design language established on other pages.
