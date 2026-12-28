import { AttributeBadges } from '@/components/ui/attribute-badges.js';
import ErrorRetry from '@/components/ui/error-retry.js';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { useFindTestArtifacts } from '@/hooks/api/test-artifacts/use-find-test-artifacts.js';
import { cn } from '@/lib/utils.js';

type TestDetailsArtifactsProps = {
  testId: string | undefined;
  className?: string;
};

export const TestDetailsArtifacts = ({
  testId,
  className,
}: TestDetailsArtifactsProps) => {
  const artifactsQuery = useFindTestArtifacts({
    enabled: testId !== undefined,
    filters: { testId: testId ?? '' },
  });

  if (testId === undefined) {
    return null;
  }

  const isLoading = Boolean(artifactsQuery.isPending);
  const isError = Boolean(artifactsQuery.isError);
  const items = artifactsQuery.data?.body?.items ?? [];

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">
          Artifacts
          {!isLoading && !isError ? (
            <span className="ml-2">({items.length})</span>
          ) : null}
        </p>
        {isError ? (
          <ErrorRetry
            onRetry={() => artifactsQuery.refetch()}
            className="text-xs"
            label={'Err.'}
          />
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError ? null : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No artifacts</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map(artifact => (
            <li
              key={artifact.id}
              className="rounded border border-border p-3 text-sm"
            >
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-medium">{artifact.name}</span>
                <span className="text-muted-foreground">{artifact.typeId}</span>
              </div>
              <EntityAuditInline entity={artifact} />
              {artifact.attributes.length > 0 ? (
                <div className="mt-2">
                  <AttributeBadges attributes={artifact.attributes} />
                </div>
              ) : null}
              <pre className="mt-2 overflow-auto rounded bg-muted p-2 font-mono text-xs">
                {JSON.stringify(artifact.payload, null, 2)}
              </pre>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
