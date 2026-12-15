import ErrorRetry from "@/components/ui/error-retry.js";
import { PaginationBlock } from "@/components/ui/pagination-block.jsx";
import { ScrollArea } from "@/components/ui/scroll-area.js";
import { Skeleton } from "@/components/ui/skeleton.jsx";
import type { ReactNode } from "react";

export type EntityListShellProps = {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  isEmpty: boolean;
  emptyTitle: string;
  emptyDescription?: string;
  children: ReactNode;
  pagination?: {
    page: number;
    pageSize: number;
    totalItems: number;
    setPage: (page: number) => void;
    setPageSize: (pageSize: number) => void;
  };
};

export function EntityListShell({
  isPending,
  isError,
  onRetry,
  isEmpty,
  emptyTitle,
  emptyDescription = "Try adjusting filters",
  children,
  pagination,
}: EntityListShellProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        {isPending && (
          <div className="flex flex-col gap-2 p-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex flex-col gap-1 rounded-lg border p-3"
              >
                <div className="flex items-center">
                  <Skeleton className="h-4 w-32" />
                  <div className="ml-auto">
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <div className="mt-2">
                  <Skeleton className="h-3 w-40" />
                </div>
                <div className="mt-2">
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isPending && isError && (
          <div className="flex h-full items-center justify-center p-4">
            <div className="text-center">
              <ErrorRetry onRetry={onRetry} />
            </div>
          </div>
        )}

        {!isPending && !isError && isEmpty && (
          <div className="flex h-40 items-center justify-center">
            <div className="text-center">
              <p className="text-lg font-bold text-secondary-foreground">
                {emptyTitle}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {emptyDescription}
              </p>
            </div>
          </div>
        )}

        {!isPending && !isError && !isEmpty && (
          <div className="flex flex-col gap-2 p-2">{children}</div>
        )}
      </ScrollArea>

      {pagination && (
        <div className="border-t">
          <PaginationBlock
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            setPage={pagination.setPage}
            setPageSize={pagination.setPageSize}
          />
        </div>
      )}
    </div>
  );
}
