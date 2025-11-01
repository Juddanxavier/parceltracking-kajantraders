'use client';

import { toast } from 'sonner';
import { CheckCircle2, XCircle, Info, Loader2 } from 'lucide-react';
import React from 'react';

/**
 * A unified notification system built on top of shadcn/sonner.
 * Provides easy-to-use helpers for success, error, info, and loading states.
 */

export const notify = {
  success: (message: string, description?: string) =>
    toast.success(
      <div className="flex items-start gap-2">
        {/* <CheckCircle2 className="text-green-500 h-5 w-5 mt-0.5" /> */}
        <div>
          <p className="font-medium">{message}</p>
          {description && <p className="text-sm opacity-80">{description}</p>}
        </div>
      </div>
    ),

  error: (message: string, description?: string) =>
    toast.error(
      <div className="flex items-start gap-2">
        {/* <XCircle className="text-red-500 h-5 w-5 mt-0.5" /> */}
        <div>
          <p className="font-medium">{message}</p>
          {description && <p className="text-sm opacity-80">{description}</p>}
        </div>
      </div>
    ),

  info: (message: string, description?: string) =>
    toast(
      <div className="flex items-start gap-2">
        {/* <Info className="text-blue-500 h-5 w-5 mt-0.5" /> */}
        <div>
          <p className="font-medium">{message}</p>
          {description && <p className="text-sm opacity-80">{description}</p>}
        </div>
      </div>
    ),

  loading: (message: string) =>
    toast.loading(
      <div className="flex items-center gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-zinc-500" />
        <p>{message}</p>
      </div>
    ),
};
