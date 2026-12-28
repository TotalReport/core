import type { TestError } from '@total-report/core-contract/client';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button.jsx';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible.jsx';
import ErrorRetry from '@/components/ui/error-retry.js';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { useFindTestErrors } from '@/hooks/api/test-errors/use-find-test-errors.js';
import { useFindTestSteps } from '@/hooks/api/test-steps/use-find-test-steps.js';
import { cn } from '@/lib/utils.js';
import { Skeleton } from '../../components/ui/skeleton.jsx';

type TestsDetailsStepsProps = {
  testId: string | undefined;
  className?: string;
};

export const TestDetailsSteps = ({
  testId,
  className,
}: TestsDetailsStepsProps) => {
  const testQuery = useFindTestSteps({
    enabled: testId !== undefined,
    filters: { testId: testId ?? '' },
  });
  const errorsQuery = useFindTestErrors({
    testId,
    enabled: testId !== undefined,
  });
  const errors = errorsQuery.data?.body ?? [];

  // undefined case: testId not provided
  if (testId === undefined) {
    return (
      <div className={cn('text-muted-foreground text-sm', className)}>
        — / —
      </div>
    );
  }

  const isLoading = Boolean(testQuery.isPending);
  const isError = Boolean(testQuery.isError);
  const hasData = Array.isArray(testQuery.data?.body);
  const count = hasData ? (testQuery.data?.body?.length ?? 0) : 0;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <Collapsible>
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground">
            Steps
            {isLoading ? (
              <span className="ml-2 inline-block">
                <Skeleton className="h-3 w-12" />
              </span>
            ) : !isError && hasData ? (
              // Only show count when query has data and is not loading or errored
              <span className="ml-2">({count})</span>
            ) : null}
            {!isError && (
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="ml-1 align-middle"
                  aria-label="Toggle steps"
                >
                  <ChevronDown />
                </Button>
              </CollapsibleTrigger>
            )}
          </p>

          {isError ? (
            <div className="ml-3">
              <ErrorRetry
                onRetry={() => testQuery?.refetch()}
                className="text-xs"
                label={'Err.'}
              />
            </div>
          ) : null}
        </div>

        {!isError && (
          <CollapsibleContent>
            {testQuery == null ? (
              // If the hook was not initialized because id is undefined, show undefined placeholder
              <div className={cn('text-muted-foreground text-sm mt-1')}>
                — / —
              </div>
            ) : testQuery.isPending ? (
              <div className="mt-1 flex items-center gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-24" />
              </div>
            ) : (
              <ol className="list-decimal ml-4 mt-1">
                {testQuery.data?.body?.length ? (
                  testQuery.data.body.map(s => (
                    <li key={s.id} className="text-sm mb-2">
                      <Collapsible>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'inline-block h-2 w-2 rounded-full',
                                s.isSuccessful
                                  ? 'bg-step-successfull'
                                  : 'bg-step-failed',
                              )}
                              aria-hidden
                            />
                            <CollapsibleTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-auto px-1.5 py-0.5 text-sm font-medium"
                              >
                                {s.name}
                              </Button>
                            </CollapsibleTrigger>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            #{s.id}
                          </div>
                        </div>

                        <CollapsibleContent>
                          <div className="text-xs text-muted-foreground mt-1">
                            <div>Thread: {s.thread ?? '-'}</div>
                            <div>Process: {s.process ?? '-'}</div>
                            <div>
                              Started:{' '}
                              {s.startedTimestamp
                                ? new Date(s.startedTimestamp).toLocaleString()
                                : '-'}
                            </div>
                            <div>
                              Finished:{' '}
                              {s.finishedTimestamp
                                ? new Date(s.finishedTimestamp).toLocaleString()
                                : '-'}
                            </div>
                            <EntityAuditInline entity={s} />
                            {(errors as TestError[])
                              .filter(
                                (error: TestError) => error.stepId === s.id,
                              )
                              .map((error: TestError) => (
                                <div key={error.id} className="mt-1">
                                  <div className="text-xs font-medium text-destructive">
                                    {error.name}
                                  </div>
                                  <pre className="whitespace-pre-wrap text-xs">
                                    {error.message}
                                  </pre>
                                  <EntityAuditInline entity={error} />
                                </div>
                              ))}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-muted-foreground">No steps</li>
                )}
              </ol>
            )}
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
};
