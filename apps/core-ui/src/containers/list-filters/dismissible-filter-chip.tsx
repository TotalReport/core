import { Badge } from "@/components/ui/badge.js";
import { X } from "lucide-react";

export function DismissibleFilterChip({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <Badge variant="secondary" className="gap-1 pr-1">
      <span className="max-w-48 truncate">{label}</span>
      <button
        type="button"
        className="rounded-sm p-0.5 hover:bg-muted"
        aria-label={`Clear ${label} filter`}
        onClick={onClear}
      >
        <X className="size-3" />
      </button>
    </Badge>
  );
}
