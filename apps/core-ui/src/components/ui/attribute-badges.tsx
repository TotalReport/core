import { Badge } from '@/components/ui/badge.jsx';
import { formatAttributeLabel } from '@/lib/attr.js';

export type AttributeBadgeItem = {
  key?: string;
  value: string;
};

export function AttributeBadges({
  attributes,
  className,
}: {
  attributes: AttributeBadgeItem[] | undefined;
  className?: string;
}) {
  if (attributes === undefined || attributes.length === 0) {
    return null;
  }

  return (
    <div className={className ?? 'flex flex-wrap gap-1'}>
      {attributes.map(attribute => (
        <Badge
          key={`${attribute.key ?? ''}=${attribute.value}`}
          variant="secondary"
        >
          {formatAttributeLabel(attribute)}
        </Badge>
      ))}
    </div>
  );
}
