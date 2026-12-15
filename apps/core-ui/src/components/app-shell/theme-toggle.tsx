import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { type Theme, useTheme } from '@/components/providers/theme-provider.js';
import { Button } from '@/components/ui/button.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.js';
import { SidebarMenuButton } from '@/components/ui/sidebar.js';

const THEME_OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

/** Prefer an immediate visual change when leaving system. */
function nextTheme(current: Theme, resolved: 'light' | 'dark'): Theme {
  if (current === 'system') {
    return resolved === 'dark' ? 'light' : 'dark';
  }
  if (current === 'light') return 'dark';
  return 'system';
}

export function ThemeToggle({
  compact = false,
  variant = 'button',
}: {
  compact?: boolean;
  /** Sidebar uses click-to-cycle (avoids tooltip+dropdown positioning bugs). */
  variant?: 'button' | 'sidebar';
}) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const ActiveIcon =
    theme === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;
  const activeLabel =
    THEME_OPTIONS.find(option => option.value === theme)?.label ?? 'Theme';

  if (variant === 'sidebar') {
    return (
      <SidebarMenuButton
        type="button"
        tooltip={`Theme: ${activeLabel} (click to change)`}
        onClick={() => setTheme(nextTheme(theme, resolvedTheme))}
      >
        <ActiveIcon />
        <span>Theme</span>
      </SidebarMenuButton>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? 'icon-sm' : 'sm'}
          className={compact ? undefined : 'justify-start gap-2'}
          aria-label="Change theme"
        >
          <ActiveIcon className="size-4" />
          {!compact && <span>Theme</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="min-w-40"
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <DropdownMenuItem
            key={value}
            onSelect={() => setTheme(value)}
            className="gap-2"
          >
            <Icon className="size-4" />
            <span className="flex-1">{label}</span>
            {theme === value && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
