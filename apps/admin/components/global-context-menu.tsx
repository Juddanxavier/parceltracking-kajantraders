/** @format */

'use client';

import { Copy, RefreshCw, Settings } from 'lucide-react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@workspace/ui/components/context-menu';
import { toast } from 'sonner';

interface GlobalContextMenuProps {
  children: React.ReactNode;
}

export function GlobalContextMenu({ children }: GlobalContextMenuProps) {
  const handleRefresh = () => {
    window.location.reload();
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('URL copied to clipboard');
    } catch (error) {
      toast.error('Failed to copy URL');
    }
  };

  const handleSettings = () => {
    // Navigate to settings or open settings modal
    toast.info('Settings coming soon');
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger className='flex-1'>{children}</ContextMenuTrigger>
      <ContextMenuContent className='w-64'>
        <ContextMenuItem onClick={handleRefresh}>
          <RefreshCw className='mr-2 h-4 w-4' />
          <span>Refresh Page</span>
          <ContextMenuShortcut>⌘R</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onClick={handleCopyUrl}>
          <Copy className='mr-2 h-4 w-4' />
          <span>Copy URL</span>
          <ContextMenuShortcut>⌘C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onClick={handleSettings}>
          <Settings className='mr-2 h-4 w-4' />
          <span>Settings</span>
          <ContextMenuShortcut>⌘,</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
