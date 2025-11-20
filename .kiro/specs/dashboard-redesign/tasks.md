# Implementation Plan

- [x] 1. Update dashboard page structure
  - Modify `apps/admin/app/(dashboard)/dashboard/page.tsx` to match the layout pattern used in shipments and leads pages
  - Replace the current wrapper div structure with separate sections for header, stats, and content
  - Apply consistent padding classes (px-4 lg:px-6) to each section
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Redesign page header section
  - Add a new header section with the same structure as shipments/leads pages
  - Include page title with "text-3xl font-bold tracking-tight" classes
  - Add page description with "text-muted-foreground" class
  - Wrap header content in a div with "flex items-center justify-between px-4 lg:px-6" classes
  - _Requirements: 1.1, 1.2_

- [x] 3. Update stats cards grid wrapper
  - Apply the gradient background classes to the stats cards grid container
  - Add the full class string: `*:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4`
  - Ensure the grid maintains responsive breakpoints
  - _Requirements: 1.4, 2.2_

- [x] 4. Refactor individual stats cards
  - Add `@container/card` class to each Card component
  - Ensure CardHeader, CardTitle, CardDescription, CardAction, and CardFooter structure matches other pages
  - Apply responsive text sizing classes: `text-2xl font-semibold tabular-nums @[250px]/card:text-3xl` to CardTitle
  - Verify Badge components in CardAction sections use IconTrendingUp/IconTrendingDown
  - Update CardFooter to use the consistent structure with icon and description
  - _Requirements: 2.1, 2.3, 2.4, 2.5_

- [x] 5. Restructure charts section layout



  - Wrap the charts grid in a div with `px-4 lg:px-6` classes
  - Update the charts grid to use `grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3` classes
  - Ensure each chart is wrapped in a Card component
  - _Requirements: 1.3, 3.1, 3.4_

- [x] 6. Update chart card structure
  - Ensure each chart has CardHeader with CardTitle and CardDescription
  - Wrap chart content in CardContent with consistent padding
  - Verify ChartContainer components remain properly configured
  - Maintain all existing chart configurations and data
  - _Requirements: 3.1, 3.2, 3.3, 3.5_

- [x] 7. Verify data fetching and state management
  - Confirm all existing data fetching logic remains unchanged
  - Verify loading states display correctly with the new layout
  - Test error states render properly
  - Ensure stats calculations continue to work as expected
  - _Requirements: 4.1, 4.3, 4.4_

- [x] 8. Test responsive behavior
  - Verify layout works correctly at mobile breakpoints
  - Test stats cards grid at @xl/main and @5xl/main breakpoints
  - Confirm charts grid responds correctly at lg and xl breakpoints
  - Validate container query typography changes at @[250px]/card
  - _Requirements: 4.5_

- [x] 9. Visual consistency validation






  - Compare dashboard layout side-by-side with shipments and leads pages
  - Verify spacing and padding matches exactly
  - Confirm gradient backgrounds render correctly
  - Check that all icons and badges align properly
  - _Requirements: 1.1, 1.2, 1.3, 2.2_

- [x] 10. Cross-browser testing





  - Test in Chrome, Firefox, Safari, and Edge
  - Verify gradient backgrounds render consistently across browsers
  - Confirm container queries work in all supported browsers
  - Check for any layout inconsistencies
  - _Requirements: 4.5_
