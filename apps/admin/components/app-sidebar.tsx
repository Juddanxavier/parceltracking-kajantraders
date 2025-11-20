/** @format */

'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  IconDashboard,
  IconInnerShadowTop,
  IconListDetails,
  IconSettings,
  IconTruck,
  IconUsers,
} from '@tabler/icons-react';
import { NavMain } from '@/components/nav-main';
import { NavSecondary } from '@/components/nav-secondary';
import { NavUser } from '@/components/nav-user';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@workspace/ui/components/sidebar';

const data = {
  user: {
    name: 'Admin User',
    email: 'admin@company.com',
    avatar: '/avatars/default.jpg',
  },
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
    },
    {
      title: 'Shipments',
      url: '/shipments',
      icon: IconTruck,
    },
    {
      title: 'Users',
      url: '/users',
      icon: IconUsers,
    },
    {
      title: 'Notifications',
      url: '/notifications',
      icon: IconInnerShadowTop,
    },
  ],
  navSecondary: [
    {
      title: 'Settings',
      url: '/settings',
      icon: IconSettings,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible='offcanvas' {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className='data-[slot=sidebar-menu-button]:!p-1.5'>
              <Link href='/dashboard'>
                <IconTruck className='!size-5' />
                <span className='text-base font-semibold'>Shipment Admin</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavSecondary items={data.navSecondary} className='mt-auto' />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={data.user} />
      </SidebarFooter>
    </Sidebar>
  );
}
