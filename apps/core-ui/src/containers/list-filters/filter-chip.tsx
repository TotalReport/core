import { ChevronDown, X } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover.js';

/**
 * A filter on the bar: `label: value` with a dropdown editor and a remove
 * button. Stays on the bar until removed, even while it has no value.
 */
export function FilterChip({
  label,
  summary,
  open,
  onOpenChange,
  onRemove,
  children,
}: {
  label: string;
  summary: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <div className="inline-flex h-8 items-center rounded-full border bg-secondary text-sm text-secondary-foreground">
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex h-full max-w-72 items-center gap-1 rounded-l-full pl-3 pr-1 hover:bg-accent"
          >
            <span className="shrink-0 whitespace-nowrap text-muted-foreground">
              {label}:
            </span>
            <span className="truncate font-medium">
              {summary ?? <span className="text-muted-foreground">Any</span>}
            </span>
            <ChevronDown className="size-3.5 shrink-0 opacity-60" />
          </button>
        </PopoverTrigger>
        <button
          type="button"
          className="inline-flex h-full items-center rounded-r-full pl-1 pr-2 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={`Remove ${label} filter`}
          onClick={onRemove}
        >
          <X className="size-3.5" />
        </button>
      </div>
      <PopoverContent>{children}</PopoverContent>
    </Popover>
  );
}
