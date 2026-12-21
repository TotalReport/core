import { Link, useLocation } from '@modern-js/runtime/router';
import {
  Bug,
  Code2,
  LayoutDashboard,
  ListChecks,
  Network,
  Puzzle,
  Rocket,
  Settings,
} from 'lucide-react';
import { ThemeToggle } from '@/components/app-shell/theme-toggle.js';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar.js';
import { cn } from '@/lib/utils.js';

const NAV_ITEMS = [
  { title: 'Dashboards', href: '/dashboards', icon: LayoutDashboard },
  { title: 'Launches', href: '/launches', icon: Rocket },
  { title: 'Tests', href: '/tests', icon: ListChecks },
  { title: 'Issues', href: '/issues', icon: Bug },
  { title: 'Behaviors', href: '/behaviors', icon: Network },
  { title: 'Packages', href: '/packages', icon: Code2 },
] as const;

const FOOTER_ITEMS = [
  { title: 'Plugins', href: '/plugins', icon: Puzzle },
  { title: 'Settings', href: '/settings', icon: Settings },
] as const;

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar() {
  const location = useLocation();
  const { isMobile, setOpenMobile, state } = useSidebar();
  const collapsed = !isMobile && state === 'collapsed';

  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="border-b border-sidebar-border">
        <div
          className={cn(
            'flex items-center py-1.5',
            collapsed ? 'justify-center px-1' : 'gap-2 px-2',
          )}
        >
          <Link
            to="/launches"
            className={cn(
              'flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
              collapsed ? 'size-8 justify-center' : 'min-w-0 flex-1',
            )}
            aria-label="Total Report"
            onClick={() => setOpenMobile(false)}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-xs font-semibold tracking-tight text-sidebar-primary-foreground">
              TR
            </span>
            {!collapsed && (
              <span className="truncate font-semibold tracking-tight text-sidebar-foreground">
                Total Report
              </span>
            )}
          </Link>
          {!collapsed && <SidebarTrigger className="ml-auto" />}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map(item => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActivePath(location.pathname, item.href)}
                    tooltip={item.title}
                  >
                    <Link to={item.href} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          {FOOTER_ITEMS.map(item => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={isActivePath(location.pathname, item.href)}
                tooltip={item.title}
              >
                <Link to={item.href} onClick={() => setOpenMobile(false)}>
                  <item.icon />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
          <SidebarMenuItem>
            <ThemeToggle variant="sidebar" />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
