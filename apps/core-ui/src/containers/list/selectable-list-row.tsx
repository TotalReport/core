import { cn } from "@/lib/utils.js";
import { formatDistanceToNow } from "date-fns";
import type { ReactNode } from "react";

type CommonRowProps = {
  title: string;
  timestamp: Date | string;
  selected: boolean;
  /** Secondary line under the title (same column). */
  meta?: ReactNode;
  /** Full-width block between header and footer. */
  body?: ReactNode;
  footer?: ReactNode;
  className?: string;
};

type AnchorRowProps = CommonRowProps & {
  as: "a";
  href: string;
  onClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
};

type ButtonRowProps = CommonRowProps & {
  as?: "button";
  href?: never;
  onClick: () => void;
};

export type SelectableListRowProps = AnchorRowProps | ButtonRowProps;

export function SelectableListRow(props: SelectableListRowProps) {
  const { title, timestamp, selected, meta, body, footer, className } = props;

  const rowClassName = cn(
    "flex w-full flex-col gap-1.5 rounded-md border border-transparent px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent/60",
    selected && "border-border bg-muted/70",
    className,
  );

  const content = (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-medium leading-snug">{title}</div>
          {meta}
        </div>
        <div
          className={cn(
            "shrink-0 text-xs tabular-nums",
            selected ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {formatDistanceToNow(new Date(timestamp), { addSuffix: true })}
        </div>
      </div>
      {body}
      {footer}
    </>
  );

  if (props.as === "a") {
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
