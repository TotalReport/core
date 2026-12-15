import { Input } from "@/components/ui/input.js";
import { FilterEditorShell } from "@/containers/list-filters/filter-editor-shell.jsx";
import { useState } from "react";

type TitleCapableFilters = {
  "title~cnt"?: string;
};

type AttrCapableFilters = {
  attr?: string[];
};

export function TitleContainsFilterEditor<TFilters extends TitleCapableFilters>({
  value,
  apply,
  close,
}: {
  value: TFilters;
  apply: (v: TFilters) => void;
  close: () => void;
}) {
  const [filterValue, setFilterValue] = useState(
    value?.["title~cnt"] ? value["title~cnt"] : "",
  );

  return (
    <FilterEditorShell
      title="Title"
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() =>
        apply({ ...value, "title~cnt": filterValue || undefined })
      }
    >
      <Input
        type="text"
        placeholder="Filter by title..."
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
    </FilterEditorShell>
  );
}

export function AttributesFilterEditor<TFilters extends AttrCapableFilters>({
  value,
  apply,
  close,
  placeholder = "owner=qa\nflaky",
}: {
  value: TFilters;
  apply: (v: TFilters) => void;
  close: () => void;
  placeholder?: string;
}) {
  const [filterValue, setFilterValue] = useState(
    value?.attr?.join("\n") ?? "",
  );

  return (
    <FilterEditorShell
      title="Attributes"
      onClose={close}
      onClear={() => setFilterValue("")}
      onApply={() => {
        const attributes = filterValue
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0);
        apply({
          ...value,
          attr: attributes.length > 0 ? attributes : undefined,
        });
      }}
    >
      <textarea
        className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        placeholder={placeholder}
        value={filterValue}
        onChange={(e) => setFilterValue(e.target.value)}
      />
      <p className="text-xs text-muted-foreground">
        One attribute per line. Use key=value, or a bare value for a tag.
      </p>
    </FilterEditorShell>
  );
}
