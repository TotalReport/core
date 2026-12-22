import { Search } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input.js';
import { useFindLaunch } from '@/hooks/api/launches/use-find-launch.js';
import { useFindLaunches } from '@/hooks/api/launches/use-find-launches.js';
import { SingleOptionEditor } from './filter-editors.jsx';

/** Name of the launch selected by `launchId`, for the chip summary. */
export function LaunchSummary({ launchId }: { launchId: string }) {
  const launch = useFindLaunch({ filters: { id: launchId } });
  return <>{launch.data?.body?.name || `Launch ${launchId}`}</>;
}

/**
 * Picks one exact launch (`launchId`). Launch name and launch attribute filters
 * belong beside this one in the Launch group.
 */
export function LaunchPicker({
  launchId,
  onSelect,
}: {
  launchId: string | undefined;
  onSelect: (launchId: string) => void;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const launchesQuery = useFindLaunches({
    pagination: { offset: 0, limit: 50 },
    filters: { titleContains: searchTerm || undefined },
  });

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2 top-2 size-4 text-muted-foreground" />
        <Input
          autoFocus
          aria-label="Search launches"
          className="h-8 pl-8 text-sm"
          placeholder="Search launches…"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>
      <SingleOptionEditor
        options={
          launchesQuery.data?.body.items.map(launch => ({
            id: launch.id,
            label: launch.name,
          })) ?? []
        }
        isPending={launchesQuery.isPending}
        isError={launchesQuery.isError}
        selected={launchId}
        onSelect={onSelect}
        emptyText="No launches found"
      />
    </div>
  );
}
