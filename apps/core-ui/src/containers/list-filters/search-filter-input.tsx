import { X } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input.js';

/** Inline search on the filter bar. Applies on Enter or when it loses focus. */
export function SearchFilterInput({
  value,
  onChange,
  placeholder = 'Search by name…',
}: {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
}) {
  // Remount when the applied value changes elsewhere (Clear all).
  return (
    <SearchInput
      key={value ?? ''}
      value={value ?? ''}
      onChange={onChange}
      placeholder={placeholder}
    />
  );
}

function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string | undefined) => void;
  placeholder: string;
}) {
  const [text, setText] = useState(value);
  const apply = () => {
    const next = text.trim();
    if (next !== value) {
      onChange(next || undefined);
    }
  };

  return (
    <div className="relative">
      <Input
        type="text"
        aria-label={placeholder}
        className="h-8 w-56 rounded-full pr-8 text-sm"
        placeholder={placeholder}
        value={text}
        onChange={e => setText(e.target.value)}
        onBlur={apply}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            apply();
          }
        }}
      />
      {text !== '' && (
        <button
          type="button"
          className="absolute right-2 top-1.5 rounded-sm p-0.5 text-muted-foreground hover:bg-muted"
          aria-label="Clear search"
          onMouseDown={e => e.preventDefault()}
          onClick={() => {
            setText('');
            onChange(undefined);
          }}
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
