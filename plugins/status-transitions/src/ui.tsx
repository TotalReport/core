import {
  defineUiPlugin,
  type EntityType,
  type PluginHost,
  type TestFilterBarProps,
  type WidgetEditorProps,
  type WidgetRendererProps,
} from "@total-report/widget-plugin-api";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  defaultNamedFilter,
  isRecord,
  normalizeFilters,
  normalizeUniqueness,
  toConfigFilter,
  type NamedTestFilter,
} from "./config.js";
import {
  statusesOf,
  transitionsOf,
  type StatusMeta,
  type TransitionCount,
  type TransitionKind,
} from "./data.js";
import "./ui.css";

const ENTITY_TYPES: EntityType[] = ["test", "beforeTest", "afterTest"];

const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  test: "Tests",
  beforeTest: "Before Tests",
  afterTest: "After Tests",
};

const KIND_ORDER: TransitionKind[] = [
  "unchanged",
  "changed",
  "appeared",
  "disappeared",
];

const KIND_LABELS: Record<TransitionKind, string> = {
  unchanged: "Unchanged",
  changed: "Changed status",
  appeared: "Appeared",
  disappeared: "Disappeared",
};

const STATUS_ORDER = [
  "PS",
  "PW",
  "FL",
  "PB",
  "AB",
  "SI",
  "ND",
  "TI",
  "SK",
  "AR",
];

const FALLBACK_COLOR = "#808080";

const statusRank = (statusId: string | null): number => {
  if (statusId === null) {
    return STATUS_ORDER.length + 1;
  }
  const index = STATUS_ORDER.indexOf(statusId);
  return index === -1 ? STATUS_ORDER.length : index;
};

const statusMeta = (
  statuses: StatusMeta[],
  statusId: string | null,
): { title: string; color: string } => {
  if (statusId === null) {
    return { title: "Not set", color: FALLBACK_COLOR };
  }
  const match = statuses.find((status) => status.id === statusId);
  return {
    title: match?.title ?? statusId,
    color: match?.color ?? FALLBACK_COLOR,
  };
};

const sumCounts = (rows: TransitionCount[]): number =>
  rows.reduce((sum, row) => sum + row.count, 0);

const sortRows = (rows: TransitionCount[]): TransitionCount[] =>
  [...rows].sort((left, right) => {
    const from = statusRank(left.fromStatusId) - statusRank(right.fromStatusId);
    if (from !== 0) {
      return from;
    }
    return statusRank(left.toStatusId) - statusRank(right.toStatusId);
  });

function Chevron({ expanded }: { expanded: boolean }) {
  return (
    <svg
      className="tr-status-transitions-chevron"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {expanded ? <path d="m6 9 6 6 6-6" /> : <path d="m9 18 6-6-6-6" />}
    </svg>
  );
}

function StatusDot({ color, title }: { color: string; title: string }) {
  return (
    <span
      className="tr-status-transitions-dot"
      style={{ backgroundColor: color }}
      title={title}
    />
  );
}

function StatusLabel({ status }: { status: { title: string; color: string } }) {
  return (
    <span className="tr-status-transitions-status">
      <StatusDot color={status.color} title={status.title} />
      <span className="tr-status-transitions-row-title">{status.title}</span>
    </span>
  );
}

const NavigateContext = createContext<PluginHost["navigate"] | undefined>(
  undefined,
);

function TransitionContent({
  row,
  children,
}: {
  row: TransitionCount;
  children: ReactNode;
}) {
  const navigate = useContext(NavigateContext);
  const savedFilterId = row.savedFilterId;
  if (navigate === undefined || savedFilterId === undefined) {
    return <div className="tr-status-transitions-row">{children}</div>;
  }
  const href = `/tests?savedFilterId=${encodeURIComponent(savedFilterId)}`;
  return (
    <a
      className="tr-status-transitions-row tr-status-transitions-link"
      href={href}
      title="View tests"
      onClick={(event) => {
        if (
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        event.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
}

function TransitionRow({
  row,
  statuses,
}: {
  row: TransitionCount;
  statuses: StatusMeta[];
}) {
  if (row.kind === "changed") {
    const from = statusMeta(statuses, row.fromStatusId);
    const to = statusMeta(statuses, row.toStatusId);
    return (
      <TransitionContent row={row}>
        <div className="tr-status-transitions-row-label">
          <StatusLabel status={from} />
          <span className="tr-status-transitions-arrow">→</span>
          <StatusLabel status={to} />
        </div>
        <span className="tr-status-transitions-row-count">{row.count}</span>
      </TransitionContent>
    );
  }

  const statusId =
    row.kind === "disappeared" || row.kind === "unchanged"
      ? row.fromStatusId
      : row.toStatusId;
  const status = statusMeta(statuses, statusId);
  return (
    <TransitionContent row={row}>
      <div className="tr-status-transitions-row-label">
        <StatusLabel status={status} />
      </div>
      <span className="tr-status-transitions-row-count">{row.count}</span>
    </TransitionContent>
  );
}

function KindSection({
  kind,
  rows,
  statuses,
}: {
  kind: TransitionKind;
  rows: TransitionCount[];
  statuses: StatusMeta[];
}) {
  const [expanded, setExpanded] = useState(false);
  const total = sumCounts(rows);
  if (total === 0) {
    return null;
  }
  return (
    <li>
      <div className="tr-status-transitions-kind-header">
        <button
          type="button"
          className="tr-status-transitions-toggle"
          onClick={() => setExpanded((value) => !value)}
        >
          <Chevron expanded={expanded} />
          <span className="tr-status-transitions-kind-title">
            {KIND_LABELS[kind]}
          </span>
          <span className="tr-status-transitions-kind-count">({total})</span>
        </button>
      </div>
      {expanded ? (
        <div className="tr-status-transitions-kind-body">
          {sortRows(rows).map((row) => (
            <TransitionRow
              key={`${kind}-${row.fromStatusId ?? "none"}-${row.toStatusId ?? "none"}`}
              row={row}
              statuses={statuses}
            />
          ))}
        </div>
      ) : null}
    </li>
  );
}

function EntityTypeBlock({
  entityType,
  rows,
  statuses,
}: {
  entityType: EntityType;
  rows: TransitionCount[];
  statuses: StatusMeta[];
}) {
  const [expanded, setExpanded] = useState(false);
  const byKind = KIND_ORDER.map((kind) => ({
    kind,
    rows: rows.filter((row) => row.kind === kind),
  })).filter((group) => sumCounts(group.rows) > 0);

  if (byKind.length === 0) {
    return null;
  }

  return (
    <section className="tr-status-transitions-entity">
      <div className="tr-status-transitions-entity-header">
        <button
          type="button"
          className="tr-status-transitions-toggle"
          onClick={() => setExpanded((value) => !value)}
        >
          <Chevron expanded={expanded} />
          <span className="tr-status-transitions-entity-name">
            {ENTITY_TYPE_LABELS[entityType]}
          </span>
        </button>
        <div className="tr-status-transitions-kind-totals">
          {byKind.map((group) => (
            <span
              key={`${entityType}-${group.kind}`}
              className="tr-status-transitions-kind-total"
            >
              {KIND_LABELS[group.kind]}
              <strong>{sumCounts(group.rows)}</strong>
            </span>
          ))}
        </div>
      </div>
      {expanded ? (
        <div className="tr-status-transitions-entity-body">
          <ul className="tr-status-transitions-kinds">
            {byKind.map((group) => (
              <KindSection
                key={`${entityType}-${group.kind}`}
                kind={group.kind}
                rows={group.rows}
                statuses={statuses}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function StatusTransitionsRenderer({ widget }: WidgetRendererProps) {
  const transitions = useMemo(
    () =>
      transitionsOf(
        isRecord(widget.data) ? widget.data["transitions"] : undefined,
      ),
    [widget.data],
  );
  const statuses = useMemo(
    () =>
      statusesOf(isRecord(widget.data) ? widget.data["statuses"] : undefined),
    [widget.data],
  );

  if (transitions.length === 0) {
    return (
      <p className="tr-status-transitions-empty">No matching tests found.</p>
    );
  }

  return (
    <div className="tr-status-transitions">
      {ENTITY_TYPES.map((entityType) => (
        <EntityTypeBlock
          key={entityType}
          entityType={entityType}
          rows={transitions.filter((row) => row.entityType === entityType)}
          statuses={statuses}
        />
      ))}
    </div>
  );
}

const createEditor = (TestFilterBar: ComponentType<TestFilterBarProps>) =>
  function StatusTransitionsEditor({
    widgetId,
    config,
    onChange,
    invalid,
  }: WidgetEditorProps) {
    const filters = normalizeFilters(config["filters"]);
    const parsed =
      filters.length >= 2
        ? filters.slice(0, 2)
        : [defaultNamedFilter("Filter 1"), defaultNamedFilter("Filter 2")];
    // Identity matching requires one uniqueness for both sides of the compare.
    const uniqueness = parsed[0]?.uniqueness ?? "params";
    const rows = parsed.map((filter) => ({ ...filter, uniqueness }));

    const write = (
      next: NamedTestFilter[],
      nextUniqueness = next[0]?.uniqueness ?? "params",
    ) => {
      onChange({
        filters: next.map((filter) =>
          toConfigFilter({ ...filter, uniqueness: nextUniqueness }),
        ),
      });
    };

    const updateAt = (index: number, patch: Partial<NamedTestFilter>) => {
      const next = rows.map((filter, current) =>
        current === index ? { ...filter, ...patch } : filter,
      );
      write(next, patch.uniqueness ?? next[0]?.uniqueness ?? "params");
    };

    return (
      <div className="tr-status-transitions-editor">
        {rows.map((filter, index) => {
          const nameId = `status-transitions-filter-name-${widgetId}-${index}`;
          return (
            <div
              key={`${widgetId}-filter-${index}`}
              className="tr-status-transitions-filter"
            >
              <div className="tr-status-transitions-filter-header">
                <span className="tr-status-transitions-filter-role">
                  {index === 0 ? "From" : "To"}
                </span>
                <label htmlFor={nameId}>Name</label>
                <input
                  id={nameId}
                  value={filter.name}
                  aria-invalid={invalid}
                  onChange={(event) =>
                    updateAt(index, { name: event.target.value })
                  }
                />
              </div>
              <TestFilterBar
                value={{
                  entityTypes: filter.entityTypes,
                  attributes: filter.attributes,
                  uniqueness: filter.uniqueness,
                }}
                uniquenessOptions={["params", "overall"]}
                onChange={(next) =>
                  updateAt(index, {
                    entityTypes: next.entityTypes,
                    attributes: next.attributes ?? [],
                    uniqueness: normalizeUniqueness(next.uniqueness),
                  })
                }
              />
            </div>
          );
        })}
      </div>
    );
  };

export default defineUiPlugin({
  onload(ctx) {
    const typeId = "status-transitions";
    const navigate = ctx.host.navigate.bind(ctx.host);
    ctx.registerWidgetRenderer(typeId, function StatusTransitions(props) {
      return (
        <NavigateContext.Provider value={navigate}>
          <StatusTransitionsRenderer {...props} />
        </NavigateContext.Provider>
      );
    });
    ctx.registerWidgetEditor(
      typeId,
      createEditor(ctx.host.components.TestFilterBar),
    );
    ctx.registerWidgetDefaults(typeId, {
      config: {
        filters: [
          toConfigFilter(defaultNamedFilter("Filter 1")),
          toConfigFilter(defaultNamedFilter("Filter 2")),
        ],
      },
      layout: { w: 6, h: 3 },
    });
  },
});
