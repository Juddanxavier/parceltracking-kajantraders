'use client';

import { Toaster } from './sonner';

export function SonnerProvider() {
  return (
    <Toaster
      position="bottom-right"
      // richColors
      toastOptions={{
        className: 'text-sm rounded-lg shadow-lg',
      }}
    />
  );
}
