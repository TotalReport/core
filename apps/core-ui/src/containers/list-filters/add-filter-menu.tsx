import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button.js';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover.js';

export type AddFilterOption = {
  id: string;
  label: string;
  group?: string;
};

/**
 * Multi-select of which filters are on the bar. Headings appear only when the
 * options span more than one group.
 */
export function AddFilterMenu({
  options,
  shown,
  onToggle,
}: {
  options: AddFilterOption[];
  shown: ReadonlySet<string>;
  onToggle: (id: string, show: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const groups = [...new Set(options.map(option => option.group))];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full">
          <Plus className="size-4" />
          Add filter
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-60 p-1"
        // The added filter's dropdown opens next; keep focus away from here.
        onCloseAutoFocus={e => e.preventDefault()}
      >
        {groups.map(group => (
          <div key={group ?? ''} className="py-1">
            {group && groups.length > 1 && (
              <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {group}
              </p>
            )}
            {options
              .filter(option => option.group === group)
              .map(option => (
                <label
                  key={option.id}
                  className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <input
                    type="checkbox"
                    checked={shown.has(option.id)}
                    onChange={e => {
                      onToggle(option.id, e.target.checked);
                      if (e.target.checked) {
                        setOpen(false);
                      }
                    }}
                  />
                  {option.label}
                </label>
              ))}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
