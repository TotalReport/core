import { Badge } from '@/components/ui/badge.jsx';
import { formatAttributeLabel } from '@/lib/attr.js';

export type AttributeBadgeItem = {
  key?: string;
  value: string;
};

export function AttributeBadges({
  attributes,
  className,
  onAttributeClick,
}: {
  attributes: AttributeBadgeItem[] | undefined;
  className?: string;
  onAttributeClick?: (attribute: AttributeBadgeItem) => void;
}) {
  if (attributes === undefined || attributes.length === 0) {
    return null;
  }

  return (
    <div className={className ?? 'flex flex-wrap gap-1'}>
      {attributes.map(attribute => {
        const label = formatAttributeLabel(attribute);
        if (onAttributeClick) {
          return (
            <button
              key={`${attribute.key ?? ''}=${attribute.value}`}
              type="button"
              className="rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              title={`Filter by ${label}`}
              onClick={event => {
                event.preventDefault();
                event.stopPropagation();
                onAttributeClick(attribute);
              }}
            >
              <Badge
                variant="secondary"
                className="cursor-pointer transition-colors hover:border-foreground/25 hover:bg-foreground/10"
              >
                {label}
              </Badge>
            </button>
          );
        }

        return (
          <Badge
            key={`${attribute.key ?? ''}=${attribute.value}`}
            variant="secondary"
          >
            {label}
          </Badge>
        );
      })}
    </div>
  );
}
