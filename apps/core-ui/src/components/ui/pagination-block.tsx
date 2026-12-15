import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EditableNumber } from '@/components/ui/editable-number.js';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from '@/components/ui/pagination.js';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.js';
import { totalPagesCount } from '@/lib/pagination-utils.js';
import { cn } from '@/lib/utils.js';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export interface PaginationBlockProps {
  getHref?: (page: number, pageSize: number) => string;
  page: number;
  pageSize: number;
  totalItems: number;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
}

export function PaginationBlock({
  page,
  pageSize,
  totalItems,
  setPage,
  setPageSize,
  getHref,
}: PaginationBlockProps) {
  const totalPages = Math.max(1, totalPagesCount(totalItems, pageSize));
  const startItem = totalItems > 0 ? (page - 1) * pageSize + 1 : 0;
  const endItem = Math.min(page * pageSize, totalItems);
  const pageSizeValue = String(
    PAGE_SIZE_OPTIONS.includes(pageSize as (typeof PAGE_SIZE_OPTIONS)[number])
      ? pageSize
      : pageSize,
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm">
      <div className="min-w-24 text-muted-foreground">
        {totalItems > 0 ? (
          <span>
            {startItem}–{endItem} of {totalItems}
          </span>
        ) : (
          <span>0 results</span>
        )}
      </div>

      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            {getHref ? (
              <PaginationLink
                href={getHref(page - 1, pageSize)}
                size="icon-sm"
                aria-label="Previous page"
                className={cn(page <= 1 && 'pointer-events-none opacity-40')}
              >
                <ChevronLeft className="size-4" />
              </PaginationLink>
            ) : (
              <PaginationLink
                size="icon-sm"
                aria-label="Previous page"
                onClick={() => page > 1 && setPage(page - 1)}
                className={cn(page <= 1 && 'pointer-events-none opacity-40')}
              >
                <ChevronLeft className="size-4" />
              </PaginationLink>
            )}
          </PaginationItem>
          <PaginationItem>
            <div className="flex items-center gap-1.5 px-1 tabular-nums text-foreground">
              <EditableNumber
                value={page}
                min={1}
                max={totalPages}
                onSubmit={value => setPage(Number(value))}
              />
              <span className="text-muted-foreground">/</span>
              <span className="text-muted-foreground">{totalPages}</span>
            </div>
          </PaginationItem>
          <PaginationItem>
            {getHref ? (
              <PaginationLink
                href={getHref(page + 1, pageSize)}
                size="icon-sm"
                aria-label="Next page"
                className={cn(
                  page >= totalPages && 'pointer-events-none opacity-40',
                )}
              >
                <ChevronRight className="size-4" />
              </PaginationLink>
            ) : (
              <PaginationLink
                size="icon-sm"
                aria-label="Next page"
                onClick={() => page < totalPages && setPage(page + 1)}
                className={cn(
                  page >= totalPages && 'pointer-events-none opacity-40',
                )}
              >
                <ChevronRight className="size-4" />
              </PaginationLink>
            )}
          </PaginationItem>
        </PaginationContent>
      </Pagination>

      <div className="flex items-center gap-2">
        <Select
          value={pageSizeValue}
          onValueChange={value => {
            // Parent should reset page in the same URL update as pageSize
            // (separate setPage + setPageSize races and drops one param).
            setPageSize(Number(value));
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-[4.5rem]"
            aria-label="Page size"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {PAGE_SIZE_OPTIONS.map(size => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
            {!PAGE_SIZE_OPTIONS.includes(
              pageSize as (typeof PAGE_SIZE_OPTIONS)[number],
            ) && <SelectItem value={String(pageSize)}>{pageSize}</SelectItem>}
          </SelectContent>
        </Select>
        <span className="text-muted-foreground">per page</span>
      </div>
    </div>
  );
}
