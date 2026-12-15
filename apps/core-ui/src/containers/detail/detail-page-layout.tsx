import type { ReactNode } from 'react';
import ErrorRetry from '@/components/ui/error-retry.js';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { cn } from '@/lib/utils.js';

export type DetailPageLayoutProps = {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  /** Shown while pending; defaults to a title + meta-grid skeleton. */
  pendingFallback?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function DetailPageLayout({
  isPending,
  isError,
  onRetry,
  pendingFallback,
  children,
  className,
  contentClassName,
}: DetailPageLayoutProps) {
  if (isPending) {
    return (
      <div className={cn('h-full overflow-auto p-6', className)}>
        {pendingFallback ?? <DefaultDetailPendingFallback />}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className={cn('flex h-full items-center justify-center p-6', className)}
      >
        <div className="text-center">
          <div className="mt-3">
            <ErrorRetry onRetry={onRetry} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('h-full overflow-auto', contentClassName, className)}>
      {children}
    </div>
  );
}

function DefaultDetailPendingFallback() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Skeleton className="h-8 w-48" />
        <div className="mt-2">
          <Skeleton className="h-3 w-36" />
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-4 text-sm">
        {Array.from({ length: 5 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton placeholders
          <div key={i}>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="mt-1 h-4 w-36" />
          </div>
        ))}
      </div>
    </div>
  );
}
