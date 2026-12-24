import { Check, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import { Button } from '@/components/ui/button.js';
import { Input } from '@/components/ui/input.js';
import {
  type AttributeEntity,
  useAttributeKeySuggestions,
  useAttributeValueSuggestions,
} from '@/hooks/api/attributes/use-attribute-suggestions.js';
import {
  appendAttrFilter,
  formatAttributeLabel,
  removeAttrFilter,
} from '@/lib/attr.js';

export type FilterOption = {
  id: string;
  label: string;
  /** CSS color for a leading dot (e.g. a status color). */
  color?: string;
};

export type FilterOptionsState = {
  options: FilterOption[];
  isPending?: boolean;
  isError?: boolean;
};

/** Labels of the selected options, or undefined when nothing is selected. */
export function optionsSummary(
  options: FilterOption[],
  selected: string[] | undefined,
): string | undefined {
  if (!selected || selected.length === 0) {
    return undefined;
  }
  return selected
    .map(id => options.find(o => o.id === id)?.label ?? id)
    .join(', ');
}

/** Scrollable list body with loading, error, and empty states. */
export function FilterOptionList({
  isPending,
  isError,
  isEmpty,
  emptyText = 'No options',
  errorText = 'Error loading options',
  children,
}: {
  isPending?: boolean;
  isError?: boolean;
  isEmpty: boolean;
  emptyText?: string;
  errorText?: string;
  children: ReactNode;
}) {
  const message = isPending
    ? 'Loading…'
    : isError
      ? errorText
      : isEmpty
        ? emptyText
        : null;
  return (
    <div className="max-h-64 space-y-0.5 overflow-y-auto">
      {message && (
        <p
          className={`py-2 text-center text-sm ${isError ? 'text-destructive' : 'text-muted-foreground'}`}
        >
          {message}
        </p>
      )}
      {children}
    </div>
  );
}

function OptionLabel({ option }: { option: FilterOption }) {
  return (
    <>
      {option.color && (
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: option.color }}
        />
      )}
      <span className="truncate">{option.label}</span>
    </>
  );
}

/** Checkbox list for a multi-select chip. Changes apply immediately. */
export function OptionsFilterEditor({
  options,
  isPending,
  isError,
  selected,
  onChange,
  emptyText,
}: FilterOptionsState & {
  selected: string[] | undefined;
  onChange: (selected: string[] | undefined) => void;
  emptyText?: string;
}) {
  const current = selected ?? [];
  const toggle = (id: string) => {
    const next = current.includes(id)
      ? current.filter(x => x !== id)
      : [...current, id];
    onChange(next.length > 0 ? next : undefined);
  };

  return (
    <FilterOptionList
      isPending={isPending}
      isError={isError}
      isEmpty={options.length === 0}
      emptyText={emptyText}
    >
      {options.map(option => (
        <label
          key={option.id}
          className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
        >
          <input
            type="checkbox"
            checked={current.includes(option.id)}
            onChange={() => toggle(option.id)}
          />
          <OptionLabel option={option} />
        </label>
      ))}
    </FilterOptionList>
  );
}

/** List for a single-select chip. Picking an option applies it. */
export function SingleOptionEditor({
  options,
  isPending,
  isError,
  selected,
  onSelect,
  emptyText,
}: FilterOptionsState & {
  selected: string | undefined;
  onSelect: (id: string) => void;
  emptyText?: string;
}) {
  return (
    <FilterOptionList
      isPending={isPending}
      isError={isError}
      isEmpty={options.length === 0}
      emptyText={emptyText}
    >
      {options.map(option => (
        <button
          type="button"
          key={option.id}
          className="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
          onClick={() => onSelect(option.id)}
        >
          <OptionLabel option={option} />
          {option.id === selected && (
            <Check className="ml-auto size-4 shrink-0 text-primary" />
          )}
        </button>
      ))}
    </FilterOptionList>
  );
}

/**
 * Attribute tokens (`key=value`, or a bare value for a tag). Not tied to a
 * field, so launch and test attribute filters share it. `entity` enables key
 * and value suggestions from that entity's attributes.
 */
export function AttributeTokensEditor({
  tokens,
  onChange,
  entity,
}: {
  tokens: string[] | undefined;
  onChange: (tokens: string[] | undefined) => void;
  entity?: AttributeEntity;
}) {
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const keyListId = useId();
  const valueListId = useId();
  const keySuggestions = useAttributeKeySuggestions(entity, key);
  const valueSuggestions = useAttributeValueSuggestions(entity, key, value);
  const current = tokens ?? [];
  const draft = { key: key.trim() || undefined, value: value.trim() };

  const add = () => {
    if (draft.value === '') {
      return;
    }
    onChange(appendAttrFilter(current, draft));
    setKey('');
    setValue('');
  };

  const onEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  return (
    <div className="space-y-2">
      {current.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {current.map(token => (
            <span
              key={token}
              className="inline-flex items-center gap-1 rounded-full bg-secondary py-0.5 pl-2 pr-1 text-xs font-medium"
            >
              {token}
              <button
                type="button"
                className="rounded-full p-0.5 hover:bg-muted"
                aria-label={`Remove ${token}`}
                onClick={() => onChange(removeAttrFilter(current, token))}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Input
          aria-label="Attribute key"
          className="h-8 text-sm"
          placeholder="Key (optional)"
          list={entity ? keyListId : undefined}
          autoComplete="off"
          value={key}
          onChange={e => setKey(e.target.value)}
          onKeyDown={onEnter}
        />
        <Input
          autoFocus
          aria-label="Attribute value"
          className="h-8 text-sm"
          placeholder="Value"
          list={entity ? valueListId : undefined}
          autoComplete="off"
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={onEnter}
        />
      </div>
      {entity && (
        <>
          <SuggestionList id={keyListId} items={keySuggestions} />
          <SuggestionList id={valueListId} items={valueSuggestions} />
        </>
      )}
      <Button
        size="sm"
        className="w-full"
        disabled={draft.value === ''}
        onClick={add}
      >
        Add {draft.value ? formatAttributeLabel(draft) : 'attribute'}
      </Button>
      <p className="text-xs text-muted-foreground">
        Leave the key empty for a tag such as <code>nightly</code>. Every
        attribute must match.
      </p>
    </div>
  );
}

function SuggestionList({ id, items }: { id: string; items: string[] }) {
  return (
    <datalist id={id}>
      {items.map(item => (
        <option key={item} value={item} />
      ))}
    </datalist>
  );
}

/** Single text value (ids, hashes). Applies on Enter or Apply. */
export function TextFilterEditor({
  value,
  onApply,
  placeholder,
  hint,
}: {
  value: string | undefined;
  onApply: (value: string | undefined) => void;
  placeholder?: string;
  hint?: string;
}) {
  const [text, setText] = useState(value ?? '');
  const apply = () => onApply(text.trim() || undefined);

  return (
    <div className="space-y-2">
      <Input
        autoFocus
        className="h-8 text-sm"
        placeholder={placeholder}
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            apply();
          }
        }}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="flex justify-end">
        <Button size="sm" onClick={apply}>
          Apply
        </Button>
      </div>
    </div>
  );
}
