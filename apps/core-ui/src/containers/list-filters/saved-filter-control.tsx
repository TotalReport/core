import { Link } from '@modern-js/runtime/router';
import type { SavedFilterType } from '@total-report/core-contract/client';
import { useState } from 'react';
import { Input } from '@/components/ui/input.js';
import {
  isSavedFilterId,
  useFindSavedFilters,
  useReadSavedFilter,
} from '@/hooks/api/saved-filters/use-saved-filters.js';
import { SingleOptionEditor } from './filter-editors.jsx';

const NOUNS: Record<SavedFilterType, { one: string; many: string }> = {
  tests: { one: 'test', many: 'tests' },
  launches: { one: 'launch', many: 'launches' },
  issues: { one: 'issue', many: 'issues' },
};

export function SavedFilterSummary({
  id,
  type,
}: {
  id: string;
  type: SavedFilterType;
}) {
  const saved = useReadSavedFilter(id);
  if (!isSavedFilterId(id)) {
    return <>Invalid saved filter</>;
  }
  if (saved.isError) {
    return <>Saved filter unavailable</>;
  }
  const data = saved.data?.body;
  if (!data) {
    return <>Loading…</>;
  }
  const count = data.filter.ids?.length;
  return (
    <>
      {data.name}
      {count !== undefined
        ? ` (${count} ${count === 1 ? NOUNS[data.type].one : NOUNS[data.type].many})`
        : ''}
      {data.type !== type ? ` (for ${data.type})` : ''}
    </>
  );
}

export function SavedFilterPicker({
  id,
  type,
  onSelect,
}: {
  id: string | undefined;
  type: SavedFilterType;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const saved = useFindSavedFilters(type);
  const term = search.trim().toLowerCase();
  const options =
    saved.data?.body.items
      .filter(
        item =>
          term.length === 0 ||
          item.name.toLowerCase().includes(term) ||
          item.id.toLowerCase().includes(term),
      )
      .map(item => ({ id: item.id, label: item.name })) ?? [];
  const enteredId = search.trim();
  if (
    isSavedFilterId(enteredId) &&
    !options.some(option => option.id.toLowerCase() === enteredId.toLowerCase())
  ) {
    options.unshift({ id: enteredId, label: `Use saved filter ${enteredId}` });
  }

  return (
    <div className="space-y-2">
      <Input
        autoFocus
        aria-label="Search saved filters"
        className="h-8 text-sm"
        placeholder="Search by name or enter id…"
        value={search}
        onChange={e => setSearch(e.target.value)}
      />
      <SingleOptionEditor
        options={options}
        isPending={saved.isPending}
        isError={saved.isError}
        selected={id}
        onSelect={onSelect}
        emptyText="No saved filters"
      />
    </div>
  );
}

export function SavedFilterAlert({
  id,
  type,
}: {
  id: string | undefined;
  type: SavedFilterType;
}) {
  const saved = useReadSavedFilter(id);
  if (id === undefined || id === '') {
    return null;
  }
  const data = saved.data?.body;
  if (!isSavedFilterId(id) || saved.isError) {
    return (
      <p role="alert" className="px-4 py-2 text-sm text-destructive">
        This saved filter is unavailable. It may have been removed by a new
        widget calculation. Remove the saved filter to see other {type}.
      </p>
    );
  }
  if (data && data.type !== type) {
    return (
      <p role="alert" className="px-4 py-2 text-sm text-destructive">
        This saved filter applies to {data.type}. Open it on the{' '}
        <Link
          className="underline"
          to={`/${data.type}?savedFilterId=${encodeURIComponent(id)}`}
        >
          {data.type.charAt(0).toUpperCase() + data.type.slice(1)}
        </Link>{' '}
        page or remove the saved filter.
      </p>
    );
  }
  return null;
}
