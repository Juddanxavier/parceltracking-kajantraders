/** @format */

'use client';

import { Toaster } from './sonner';

export interface NotificationProviderProps {
  children: React.ReactNode;
}

export const NotificationProvider = ({
  children,
}: NotificationProviderProps) => {
  return (
    <>
      {children}
      <Toaster richColors position='bottom-right' />
    </>
  );
};
