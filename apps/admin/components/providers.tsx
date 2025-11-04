/** @format */

'use client';

import * as React from 'react';

import { NotificationProvider } from '@workspace/ui';

export function Providers({ children }: { children: React.ReactNode }) {
  return <NotificationProvider>{children}</NotificationProvider>;
}
