# Implementation Plan

- [-] 1. Add Collapsible component to UI package













  - Check if `packages/ui/src/components/collapsible.tsx` exists
  - If not, create the shadcn Collapsible component wrapper using Radix UI
  - Export the Collapsible, CollapsibleTrigger, and CollapsibleContent components
  - Add to `packages/ui/src/index.ts` exports
  - _Requirements: 1.1, 1.2, 1.4_

- [ ] 2. Update navigation data structure in AppSidebar
  - Add `IconPlus` import to `apps/admin/components/app-sidebar.tsx`
  - Update the Leads navigation item in the `navMain` array to include an `items` property
  - Add "Add Lead" submenu item with title, url ('/leads/new'), and IconPlus icon
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 3. Add border styling to Sidebar component
  - Update the Sidebar component in `apps/admin/components/app-sidebar.tsx`
  - Add `className='border-r border-border'` prop to the Sidebar component
  - Verify the border appears in both expanded and collapsed states
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 4. Enhance NavMain component with submenu support
  - [ ] 4.1 Add required imports to NavMain component
    - Import `useState` and `useEffect` from React
    - Import `IconChevronRight` from `@tabler/icons-react`
    - Import `Collapsible`, `CollapsibleContent`, `CollapsibleTrigger` from UI package
    - Import `SidebarMenuSub`, `SidebarMenuSubButton`, `SidebarMenuSubItem` from UI package
    - Import `cn` utility if not already imported
    - _Requirements: 1.1, 1.2, 4.1_

  - [ ] 4.2 Update NavMain props type definition
    - Update the `items` prop type to include optional `items` array for submenu items
    - Define the submenu item structure with title, url, and optional icon
    - _Requirements: 1.1, 2.4_

  - [ ] 4.3 Add state management for submenu expansion
    - Add `useState` hook to track which menu items are expanded (array of titles)
    - Create `toggleItem` function to handle expand/collapse of submenus
    - _Requirements: 1.2, 1.5_

  - [ ] 4.4 Implement auto-expand logic for active submenus
    - Add `useEffect` hook that runs when pathname or items change
    - Check if current pathname matches any submenu item URL
    - Auto-expand the parent menu if a submenu item is active
    - _Requirements: 1.5, 2.5_

  - [ ] 4.5 Update render logic to support submenus
    - Check if each navigation item has submenu items
    - For items without submenus, render as regular SidebarMenuItem (existing logic)
    - For items with submenus, wrap in Collapsible component
    - Add CollapsibleTrigger with chevron icon to parent menu button
    - Render submenu items in CollapsibleContent using SidebarMenuSub components
    - _Requirements: 1.1, 1.2, 1.3, 2.4, 4.2_

  - [ ] 4.6 Add chevron icon with rotation animation
    - Add IconChevronRight to the CollapsibleTrigger button
    - Apply `ml-auto` class to position chevron on the right
    - Add conditional rotation class (`rotate-90`) when submenu is open
    - Add transition classes for smooth animation (`transition-transform duration-200`)
    - _Requirements: 1.1, 1.4, 4.5_

  - [ ] 4.7 Implement submenu item rendering
    - Map through submenu items in CollapsibleContent
    - Render each submenu item using SidebarMenuSubItem and SidebarMenuSubButton
    - Apply active state based on pathname matching submenu item URL
    - Include icon if provided in submenu item data
    - _Requirements: 1.3, 1.4, 2.4, 2.5, 4.2_

- [ ] 5. Verify responsive and accessibility features
  - Test submenu functionality with keyboard navigation (Tab, Enter, Space)
  - Verify submenu items are hidden when sidebar is collapsed
  - Confirm tooltip functionality still works for collapsed sidebar
  - Test on mobile devices to ensure submenu works in Sheet component
  - _Requirements: 4.4, 5.1, 5.2, 5.3, 5.4, 5.5_

- [ ]* 6. Visual consistency validation
  - Compare submenu styling with other sidebar elements
  - Verify indentation and spacing matches design
  - Test in both light and dark themes
  - Confirm chevron animation is smooth
  - Check border-right appearance and color
  - _Requirements: 3.1, 3.2, 4.1, 4.2, 4.3_

- [ ]* 7. Cross-browser testing
  - Test collapsible animation in Chrome, Firefox, Safari, and Edge
  - Verify border rendering consistency across browsers
  - Check chevron icon rotation in all browsers
  - Confirm submenu functionality works consistently
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
