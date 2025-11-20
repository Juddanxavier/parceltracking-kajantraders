/** @format */

'use client';

import * as React from 'react';

import { NotificationProvider } from '@workspace/ui';
import { ThemeProvider } from './theme-provider';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute='class'
      defaultTheme='system'
      enableSystem
      disableTransitionOnChange>
      <NotificationProvider>{children}</NotificationProvider>
    </ThemeProvider>
  );
}
