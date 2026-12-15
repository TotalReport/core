import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button.js';

type FilterEditorShellProps = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onClear: () => void;
  onApply: () => void;
};

export const FilterEditorShell = ({
  title,
  children,
  onClose,
  onClear,
  onApply,
}: FilterEditorShellProps) => {
  return (
    <div className="border rounded-md p-4">
      <h3 className="text-sm font-medium mb-3">{title}</h3>
      <div>{children}</div>
      <div className="flex justify-end gap-2 mt-4">
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
        <Button variant="outline" onClick={onClear}>
          Clear
        </Button>
        <Button variant="default" onClick={onApply}>
          Apply
        </Button>
      </div>
    </div>
  );
};
