import { cn } from "@/lib/utils.js";
import type { ReactNode } from "react";

export type MetaGridProps = {
  children: ReactNode;
  className?: string;
};

export function MetaGrid({ children, className }: MetaGridProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-4 text-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

export type MetaFieldProps = {
  label: string;
  children: ReactNode;
  className?: string;
};

export function MetaField({ label, children, className }: MetaFieldProps) {
  return (
    <div className={className}>
      <p className="text-muted-foreground">{label}</p>
      <div className="font-medium">{children}</div>
    </div>
  );
}
