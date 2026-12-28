import type { SavedFilterType } from '@total-report/core-contract/client';
import type { AttributeEntity } from '@/hooks/api/attributes/use-attribute-suggestions.js';
import {
  AttributeTokensEditor,
  type FilterOption,
  type FilterOptionsState,
  OptionsFilterEditor,
  optionsSummary,
  SingleOptionEditor,
  TextFilterEditor,
} from './filter-editors.jsx';
import { LaunchPicker, LaunchSummary } from './launch-filter-control.jsx';
import type { ChipFilterItem, InlineFilterItem } from './list-filter-types.js';
import {
  SavedFilterPicker,
  SavedFilterSummary,
} from './saved-filter-control.jsx';
import { SearchFilterInput } from './search-filter-input.jsx';

/** Keys of `TFilters` whose values are assignable to `TValue`. */
type FieldOf<TFilters, TValue> = {
  [K in keyof TFilters]-?: NonNullable<TFilters[K]> extends TValue ? K : never;
}[keyof TFilters] &
  string;

/** Hook returning the options of a multi-select filter. */
export type FilterOptionsSource = () => FilterOptionsState;

export const staticOptions =
  (options: FilterOption[]): FilterOptionsSource =>
  () => ({ options });

type ChipConfig = {
  label: string;
  /** Overrides the builder's default group. */
  group?: string;
};

const hasValue = (value: unknown) =>
  Array.isArray(value)
    ? value.length > 0
    : value !== undefined && value !== null && value !== '';

/**
 * Filter items bound to one URL filter field each: the item id is the field,
 * a value in the field makes it active, and clearing unsets the field.
 *
 * `group` is the default Add filter heading for chips (e.g. `Test`); launch
 * filters default to `Launch`.
 */
export function listFilterItems<TFilters>({ group }: { group?: string } = {}) {
  const set = (filters: TFilters, field: keyof TFilters, value: unknown) =>
    ({ ...filters, [field]: value }) as TFilters;

  const bound = (field: keyof TFilters & string) => ({
    id: field,
    isFilterActive: (filters: TFilters) => hasValue(filters[field]),
    clear: (filters: TFilters) => set(filters, field, undefined),
  });

  const chip = (field: keyof TFilters & string, config: ChipConfig) => ({
    kind: 'chip' as const,
    label: config.label,
    group: config.group ?? group,
    ...bound(field),
  });

  return {
    /** Inline text search, always on the bar. */
    search: ({
      field,
      placeholder,
    }: {
      field: FieldOf<TFilters, string>;
      placeholder?: string;
    }): InlineFilterItem<TFilters> => ({
      kind: 'inline',
      ...bound(field),
      render: (filters, apply) => (
        <SearchFilterInput
          value={filters[field] as string | undefined}
          onChange={value => apply(set(filters, field, value))}
          placeholder={placeholder}
        />
      ),
    }),

    /** Exact text value such as an id or hash. */
    text: ({
      field,
      placeholder,
      hint,
      ...config
    }: ChipConfig & {
      field: FieldOf<TFilters, string>;
      placeholder?: string;
      hint?: string;
    }): ChipFilterItem<TFilters> => ({
      ...chip(field, config),
      summary: filters => filters[field] as string,
      editor: (filters, apply, close) => (
        <TextFilterEditor
          value={filters[field] as string | undefined}
          placeholder={placeholder}
          hint={hint}
          onApply={value => {
            apply(set(filters, field, value));
            close();
          }}
        />
      ),
    }),

    /** Any of several options (checkboxes). */
    options: ({
      field,
      useOptions,
      emptyText,
      ...config
    }: ChipConfig & {
      field: FieldOf<TFilters, string[]>;
      useOptions: FilterOptionsSource;
      emptyText?: string;
    }): ChipFilterItem<TFilters> => ({
      ...chip(field, config),
      summary: filters => (
        <OptionsSummary
          useOptions={useOptions}
          selected={filters[field] as string[] | undefined}
        />
      ),
      editor: (filters, apply) => (
        <OptionsEditor
          useOptions={useOptions}
          selected={filters[field] as string[] | undefined}
          onChange={value => apply(set(filters, field, value))}
          emptyText={emptyText}
        />
      ),
    }),

    /** Exactly one option. */
    select: ({
      field,
      options,
      ...config
    }: ChipConfig & {
      field: FieldOf<TFilters, string>;
      options: FilterOption[];
    }): ChipFilterItem<TFilters> => ({
      ...chip(field, config),
      summary: filters => {
        const value = filters[field] as string;
        return options.find(option => option.id === value)?.label ?? value;
      },
      editor: (filters, apply, close) => (
        <SingleOptionEditor
          options={options}
          selected={filters[field] as string | undefined}
          onSelect={value => {
            apply(set(filters, field, value));
            close();
          }}
        />
      ),
    }),

    /** Attribute tokens (`key=value` or a bare tag). */
    attributes: ({
      field,
      entity,
      label = 'Attributes',
      group: attributesGroup,
    }: Partial<ChipConfig> & {
      field: FieldOf<TFilters, string[]>;
      /** Entity whose attributes are suggested while typing. */
      entity?: AttributeEntity;
    }): ChipFilterItem<TFilters> => ({
      ...chip(field, { label, group: attributesGroup }),
      summary: filters => (filters[field] as string[]).join(', '),
      editor: (filters, apply) => (
        <AttributeTokensEditor
          tokens={filters[field] as string[] | undefined}
          onChange={value => apply(set(filters, field, value))}
          entity={entity}
        />
      ),
    }),

    /** One exact launch, picked by name. */
    launch: ({
      field,
      label = 'Launch',
      group: launchGroup = 'Launch',
    }: Partial<ChipConfig> & {
      field: FieldOf<TFilters, string>;
    }): ChipFilterItem<TFilters> => ({
      ...chip(field, { label, group: launchGroup }),
      summary: filters => <LaunchSummary launchId={filters[field] as string} />,
      editor: (filters, apply, close) => (
        <LaunchPicker
          launchId={filters[field] as string | undefined}
          onSelect={value => {
            apply(set(filters, field, value));
            close();
          }}
        />
      ),
    }),

    /** A saved filter of the given list type. */
    savedFilter: ({
      field,
      type,
      label = 'Saved filter',
      group: savedFilterGroup,
    }: Partial<ChipConfig> & {
      field: FieldOf<TFilters, string>;
      type: SavedFilterType;
    }): ChipFilterItem<TFilters> => ({
      ...chip(field, { label, group: savedFilterGroup }),
      summary: filters => (
        <SavedFilterSummary id={filters[field] as string} type={type} />
      ),
      editor: (filters, apply, close) => (
        <SavedFilterPicker
          id={filters[field] as string | undefined}
          type={type}
          onSelect={value => {
            apply(set(filters, field, value));
            close();
          }}
        />
      ),
    }),
  };
}

function OptionsSummary({
  useOptions,
  selected,
}: {
  useOptions: FilterOptionsSource;
  selected: string[] | undefined;
}) {
  const { options } = useOptions();
  return <>{optionsSummary(options, selected)}</>;
}

function OptionsEditor({
  useOptions,
  ...props
}: {
  useOptions: FilterOptionsSource;
  selected: string[] | undefined;
  onChange: (selected: string[] | undefined) => void;
  emptyText?: string;
}) {
  const state = useOptions();
  return <OptionsFilterEditor {...state} {...props} />;
}
