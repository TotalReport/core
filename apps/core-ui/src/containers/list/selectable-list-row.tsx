import { formatDistanceToNow } from 'date-fns';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils.js';

type CommonRowProps = {
  title: string;
  timestamp: Date | string;
  selected: boolean;
  /** Icon or mark on the title line. Meta, body, and footer line up under the title. */
  leading?: ReactNode;
  /** Secondary line under the title (same column). */
  meta?: ReactNode;
  /** Full-width block between header and footer. */
  body?: ReactNode;
  footer?: ReactNode;
  className?: string;
};

type AnchorRowProps = CommonRowProps & {
  as: 'a';
  href: string;
  onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
};

type ButtonRowProps = CommonRowProps & {
  as?: 'button';
  href?: never;
  onClick: () => void;
};

export type SelectableListRowProps = AnchorRowProps | ButtonRowProps;

export function SelectableListRow(props: SelectableListRowProps) {
  const { title, timestamp, selected, leading, meta, body, footer, className } =
    props;
  const underTitle = leading ? 'pl-[1.375rem]' : undefined;

  const rowClassName = cn(
    'flex w-full flex-col gap-1.5 rounded-md border border-transparent px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent/60',
    selected && 'border-border bg-muted/70',
    className,
  );

  const content = (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {leading}
            <div className="min-w-0 flex-1 font-medium leading-snug">{title}</div>
          </div>
          {meta ? <div className={underTitle}>{meta}</div> : null}
        </div>
        <div
          className={cn(
            'shrink-0 text-xs tabular-nums',
            selected ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          {formatDistanceToNow(new Date(timestamp), { addSuffix: true })}
        </div>
      </div>
      {body ? <div className={underTitle}>{body}</div> : null}
      {footer ? <div className={underTitle}>{footer}</div> : null}
    </>
  );

  if (props.as === 'a') {
    return (
      <a href={props.href} className={rowClassName} onClick={props.onClick}>
        {content}
      </a>
    );
  }

  return (
    <button type="button" className={rowClassName} onClick={props.onClick}>
      {content}
    </button>
  );
}
