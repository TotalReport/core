import { format } from 'date-fns';
import { Pencil, Trash2 } from 'lucide-react';
import { DashboardSlot } from '@/components/host/dashboard-slot.js';
import { AttributeBadges } from '@/components/ui/attribute-badges.js';
import { Button } from '@/components/ui/button.jsx';
import { DetailPageLayout } from '@/containers/detail/detail-page-layout.js';
import { EntityAuditFields } from '@/containers/detail/entity-audit.js';
import { MetaField, MetaGrid } from '@/containers/detail/meta-grid.js';
import { useFindLaunch } from '@/hooks/api/launches/use-find-launch.js';
import { buildTestsFilterPath } from '@/lib/test-statistics-utils.js';
import { TestsFilterLinkButton } from '../test-statistics/tests-filter-link-button.jsx';
import { TestsStatistics } from '../test-statistics/tests-statistics.jsx';
import { LaunchIssueSeverity } from './launch-issue-severity.jsx';

interface LaunchDetailsProps {
  launchId: string;
}

export default function LaunchDetails({ launchId }: LaunchDetailsProps) {
  const launchQuery = useFindLaunch({
    filters: { id: launchId },
  });

  const launch = launchQuery.data;

  return (
    <DetailPageLayout
      isPending={launchQuery.isPending}
      isError={launchQuery.isError || (!launchQuery.isPending && !launch)}
      onRetry={() => {
        launchQuery.refetch();
      }}
    >
      {launch ? <LaunchDetailsContent launch={launch} /> : null}
    </DetailPageLayout>
  );
}

function LaunchDetailsContent({
  launch,
}: {
  launch: NonNullable<ReturnType<typeof useFindLaunch>['data']>;
}) {
  const allTestsHref = buildTestsFilterPath({ launchId: launch.body.id });

  return (
    <div>
      <div className="flex items-center justify-between border-b p-2">
        <h2 className="text-xl font-bold">Launch details</h2>
        <div className="flex space-x-2">
          <Button variant="outline" size="icon" aria-label="Edit launch">
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Delete launch">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="flex h-full flex-col overflow-auto p-4">
        <h1 className="pb-2 text-xl font-bold">{launch.body.name}</h1>

        <MetaGrid className="grid-cols-2">
          <MetaField label="Launch ID">{launch.body.id}</MetaField>
          <MetaField label="Started">
            {format(new Date(launch.body.startedTimestamp), 'PPpp')}
          </MetaField>
          {launch.body.finishedTimestamp && (
            <MetaField label="Finished">
              {format(new Date(launch.body.finishedTimestamp), 'PPpp')}
            </MetaField>
          )}
          <EntityAuditFields entity={launch.body} />
          {launch.body.arguments && (
            <MetaField label="Arguments" className="col-span-2">
              <pre className="mt-1 overflow-auto rounded-md bg-muted p-2 text-xs font-normal">
                {launch.body.arguments}
              </pre>
            </MetaField>
          )}
          {launch.body.attributes.length > 0 && (
            <MetaField label="Attributes" className="col-span-2">
              <div className="pt-1 font-normal">
                <AttributeBadges attributes={launch.body.attributes} />
              </div>
            </MetaField>
          )}

          <div className="col-span-2">
            <div className="flex items-center gap-1 pb-2">
              <h3 className="text-sm font-medium text-muted-foreground">
                Statistics
              </h3>
              {allTestsHref != null && (
                <TestsFilterLinkButton
                  href={allTestsHref}
                  label="View all tests for this launch"
                />
              )}
            </div>
            <DashboardSlot
              id="launch-overview"
              context={{ launchId: launch.body.id }}
            >
              <TestsStatistics launchId={launch.body.id} />
            </DashboardSlot>
          </div>
          <LaunchIssueSeverity launchId={launch.body.id} />
        </MetaGrid>
      </div>
    </div>
  );
}
