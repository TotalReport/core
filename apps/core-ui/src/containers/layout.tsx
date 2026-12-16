import type { ReactNode } from 'react';
import { AppSidebar } from '@/components/app-shell/app-sidebar.js';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar.js';

export const Layout = ({ children }: { children?: ReactNode }) => {
  return (
    <SidebarProvider defaultOpen className="h-full !min-h-0">
      <AppSidebar />
      <SidebarInset className="min-h-0 overflow-x-hidden overflow-y-hidden">
        <div className="flex h-12 shrink-0 items-center border-b px-2 md:hidden">
          <SidebarTrigger />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
};
