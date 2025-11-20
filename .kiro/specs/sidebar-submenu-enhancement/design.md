# Sidebar Submenu Enhancement - Design Document

## Overview

This design document outlines the approach for adding submenu functionality to the sidebar navigation and adding a visual border to differentiate the sidebar from the main content area. The shadcn sidebar component already includes `SidebarMenuSub` and `SidebarMenuSubButton` components, which we will leverage for the submenu implementation. The enhancement will add collapsible submenus to navigation items (starting with Leads) and apply a border-right style to the sidebar.

## Architecture

### Current State Analysis

The current sidebar implementation has these characteristics:

- Uses shadcn sidebar components with `NavMain` and `NavSecondary` for navigation
- Navigation items are defined as a flat array in `AppSidebar` component
- Each navigation item has: title, url, and icon
- No submenu structure or collapsible functionality
- No visual border separating sidebar from main content
- The shadcn sidebar component already includes `SidebarMenuSub`, `SidebarMenuSubButton`, and `SidebarMenuSubItem` components

### Target State

The enhanced sidebar will:

- Support nested submenu items under main navigation items
- Display a chevron icon to indicate expandable items
- Allow users to expand/collapse submenus
- Highlight active submenu items based on current route
- Add a border-right to the sidebar for visual separation
- Maintain compatibility with existing sidebar features (collapse, tooltips, mobile)
- Start with "Add Lead" submenu under the Leads section

## Components and Interfaces

### Data Structure

Update the navigation data structure to support optional submenu items:

```typescript
interface NavItem {
  title: string;
  url: string;
  icon?: Icon;
  items?: NavSubItem[];  // Optional submenu items
}

interface NavSubItem {
  title: string;
  url: string;
  icon?: Icon;
}
```

### Updated AppSidebar Data

```typescript
const data = {
  navMain: [
    {
      title: 'Dashboard',
      url: '/dashboard',
      icon: IconDashboard,
    },
    {
      title: 'Leads',
      url: '/leads',
      icon: IconListDetails,
      items: [
        {
          title: 'Add Lead',
          url: '/leads/new',
          icon: IconPlus,
        },
      ],
    },
    {
      title: 'Shipments',
      url: '/shipments',
      icon: IconTruck,
    },
    // ... other items
  ],
};
```

### NavMain Component Enhancement

The `NavMain` component will be updated to:

1. Check if a navigation item has submenu items
2. Render a collapsible trigger with chevron icon for items with submenus
3. Use the existing `SidebarMenuSub` component for submenu rendering
4. Track expanded state for each submenu
5. Highlight active submenu items

```typescript
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconChevronRight, type Icon } from '@tabler/icons-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@workspace/ui/components/collapsible';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@workspace/ui/components/sidebar';

export function NavMain({
  items,
}: {
  items: {
    title: string;
    url: string;
    icon?: Icon;
    items?: {
      title: string;
      url: string;
      icon?: Icon;
    }[];
  }[];
}) {
  const pathname = usePathname();
  const [openItems, setOpenItems] = useState<string[]>([]);

  // Auto-expand submenu if current route matches a submenu item
  useEffect(() => {
    items.forEach((item) => {
      if (item.items) {
        const hasActiveSubItem = item.items.some(
          (subItem) => pathname === subItem.url
        );
        if (hasActiveSubItem && !openItems.includes(item.title)) {
          setOpenItems((prev) => [...prev, item.title]);
        }
      }
    });
  }, [pathname, items]);

  const toggleItem = (title: string) => {
    setOpenItems((prev) =>
      prev.includes(title)
        ? prev.filter((item) => item !== title)
        : [...prev, title]
    );
  };

  return (
    <SidebarGroup>
      <SidebarGroupContent className='flex flex-col gap-2'>
        {/* Quick Create button remains unchanged */}
        
        <SidebarMenu>
          {items.map((item) => {
            const isActive = pathname === item.url;
            const hasSubItems = item.items && item.items.length > 0;
            const isOpen = openItems.includes(item.title);

            if (!hasSubItems) {
              // Regular menu item without submenu
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    tooltip={item.title}
                    asChild
                    isActive={isActive}>
                    <Link href={item.url}>
                      {item.icon && <item.icon />}
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            }

            // Menu item with submenu
            return (
              <Collapsible
                key={item.title}
                open={isOpen}
                onOpenChange={() => toggleItem(item.title)}>
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={isActive}>
                      {item.icon && <item.icon />}
                      <span>{item.title}</span>
                      <IconChevronRight
                        className={cn(
                          'ml-auto transition-transform duration-200',
                          isOpen && 'rotate-90'
                        )}
                      />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {item.items.map((subItem) => (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={pathname === subItem.url}>
                            <Link href={subItem.url}>
                              {subItem.icon && <subItem.icon />}
                              <span>{subItem.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
```

### Sidebar Border Enhancement

Add a border-right to the sidebar by modifying the `AppSidebar` component:

```typescript
export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar 
      collapsible='offcanvas' 
      className='border-r border-border'
      {...props}>
      {/* ... existing content */}
    </Sidebar>
  );
}
```

The border will use the theme's border color (`border-border`) to maintain consistency with the design system.

## Data Models

### Navigation Item Type

```typescript
interface NavItem {
  title: string;
  url: string;
  icon?: Icon;
  items?: NavSubItem[];
}

interface NavSubItem {
  title: string;
  url: string;
  icon?: Icon;
}
```

### Component State

```typescript
// Track which menu items are expanded
const [openItems, setOpenItems] = useState<string[]>([]);
```

## Implementation Details

### File Changes

**apps/admin/components/app-sidebar.tsx**

- Add `IconPlus` import from `@tabler/icons-react`
- Update the `navMain` data structure to include `items` array for Leads
- Add `className='border-r border-border'` to the Sidebar component

**apps/admin/components/nav-main.tsx**

- Add imports: `useState`, `useEffect`, `IconChevronRight`, `Collapsible`, `CollapsibleContent`, `CollapsibleTrigger`
- Add imports for submenu components: `SidebarMenuSub`, `SidebarMenuSubButton`, `SidebarMenuSubItem`
- Update the `items` prop type to include optional `items` array
- Add state management for tracking open/collapsed submenus
- Add `useEffect` to auto-expand submenus when a submenu item is active
- Update the render logic to conditionally render collapsible items with submenus
- Add chevron icon with rotation animation for expanded state

**packages/ui/src/components/collapsible.tsx** (if not exists)

- Add Radix UI Collapsible component wrapper (shadcn component)

### Styling Details

**Chevron Icon Animation**

```typescript
<IconChevronRight
  className={cn(
    'ml-auto transition-transform duration-200',
    isOpen && 'rotate-90'
  )}
/>
```

**Sidebar Border**

```typescript
className='border-r border-border'
```

The border will:
- Use 1px width (default border width)
- Use the theme's border color variable
- Extend the full height of the sidebar
- Remain visible in both expanded and collapsed states

**Submenu Styling**

The existing `SidebarMenuSub` component already includes:
- Left border for visual hierarchy
- Indentation (mx-3.5, px-2.5)
- Proper spacing (gap-1, py-0.5)
- Hidden when sidebar is collapsed

## Error Handling

No specific error handling needed beyond existing React error boundaries. The component will:

- Gracefully handle missing submenu items (render as regular item)
- Handle undefined icons (render without icon)
- Maintain existing navigation error handling

## Testing Strategy

### Visual Testing

- Verify submenu expands/collapses on click
- Confirm chevron icon rotates smoothly
- Check submenu items are properly indented
- Verify active state highlighting for submenu items
- Confirm border-right appears on sidebar
- Test in both light and dark themes

### Functional Testing

- Verify clicking submenu items navigates correctly
- Confirm active submenu auto-expands on page load
- Test keyboard navigation (Tab, Enter, Space)
- Verify submenu state persists during navigation
- Test with sidebar collapsed (submenus should be hidden)

### Responsive Testing

- Test on mobile devices (submenu should work in sheet)
- Verify collapsed sidebar hides submenus
- Test tooltip functionality when sidebar is collapsed
- Confirm border appears correctly on all screen sizes

### Cross-browser Testing

- Test collapsible animation in Chrome, Firefox, Safari, Edge
- Verify border rendering consistency
- Check chevron icon rotation

## Design Decisions and Rationales

### Decision 1: Use Existing SidebarMenuSub Components

**Rationale:** The shadcn sidebar component already includes submenu components with proper styling and accessibility. Leveraging these components ensures consistency and reduces implementation complexity.

### Decision 2: Use Radix UI Collapsible

**Rationale:** Radix UI Collapsible provides accessible, animated expand/collapse functionality with keyboard support and ARIA attributes. It's already part of the shadcn ecosystem.

### Decision 3: Auto-expand Active Submenus

**Rationale:** When a user navigates to a page with a submenu item, automatically expanding that submenu improves discoverability and helps users understand their current location in the navigation hierarchy.

### Decision 4: Chevron Icon with Rotation

**Rationale:** A rotating chevron provides clear visual feedback about the expanded/collapsed state. The 90-degree rotation is a common pattern that users understand intuitively.

### Decision 5: Simple Border Styling

**Rationale:** Using the theme's border color with a 1px width provides subtle visual separation without being distracting. This maintains the clean, modern aesthetic of the application.

### Decision 6: State Management with useState

**Rationale:** Using local component state for tracking open/closed submenus is sufficient for this use case. The state doesn't need to be shared across components or persisted beyond the current session.

### Decision 7: Start with Leads Submenu Only

**Rationale:** Implementing one submenu first allows for testing and refinement before expanding to other sections. The Leads section is a logical starting point as "Add Lead" is a common action.

## Future Enhancements

Potential future improvements:

- Persist submenu state in localStorage or cookies
- Add submenu items to other sections (Shipments, Users, etc.)
- Support multi-level nested submenus (if needed)
- Add badges or counts to submenu items
- Add keyboard shortcuts for common submenu actions
