import {
  defineUiPlugin,
  type AttributeFilter,
  type EntityType,
  type PluginHost,
  type TestFilterBarProps,
  type WidgetEditorProps,
  type WidgetRendererProps,
} from "@total-report/widget-plugin-api";
import type { EChartsType } from "echarts/core";
import { useEffect, useMemo, useRef, type ComponentType } from "react";
import {
  createChart,
  seriesForEntityType,
  stackedAreaOption,
} from "./chart.js";
import {
  defaultNamedFilter,
  isRecord,
  normalizeAttributes,
  normalizeFilters,
  normalizeUniqueness,
  toConfigFilter,
  type NamedTestFilter,
} from "./config.js";
import {
  filtersOf,
  statusGroupsOf,
  statusesOf,
  type DynamicsFilterData,
} from "./data.js";
import "./ui.css";

const ENTITY_TYPES: EntityType[] = ["test", "setup", "teardown"];

const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  test: "Tests",
  setup: "Setup",
  teardown: "Teardown",
};

const attributeTokens = (attributes: unknown): string[] => {
  const tokens: string[] = [];
  for (const item of normalizeAttributes(attributes)) {
    tokens.push(item.key ? `${item.key}=${item.value}` : item.value);
  }
  return tokens;
};

const testsHref = (options: {
  entityType: EntityType;
  statusId: string;
  attributes: AttributeFilter[];
  uniqueness: "testCaseId" | "params" | "overall";
}): string => {
  const params = new URLSearchParams();
  params.set("entityTypes", options.entityType);
  params.set("statusIds", options.statusId);
  const tokens = attributeTokens(options.attributes);
  if (tokens.length > 0) {
    params.set("attr", tokens.join("\n"));
  }
  params.set("uniqueness", options.uniqueness);
  return `/tests?${params.toString()}`;
};

const hasAnyCounts = (filters: DynamicsFilterData[]): boolean =>
  filters.some((filter) => filter.counts.some((row) => row.count > 0));

function EntityTypeChart({
  entityType,
  title,
  showTitle,
  filters,
  statuses,
  statusGroups,
  navigate,
}: {
  entityType: EntityType;
  title: string;
  showTitle: boolean;
  filters: DynamicsFilterData[];
  statuses: ReturnType<typeof statusesOf>;
  statusGroups: ReturnType<typeof statusGroupsOf>;
  navigate: PluginHost["navigate"];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const series = useMemo(
    () => seriesForEntityType(filters, entityType, statuses, statusGroups),
    [entityType, filters, statusGroups, statuses],
  );

  useEffect(() => {
    const element = containerRef.current;
    if (element === null || series.length === 0) {
      return;
    }
    const chart: EChartsType = createChart(element);
    chart.setOption(
      stackedAreaOption({
        title,
        categories: filters.map((filter) => filter.name),
        series,
      }),
    );

    const onClick = (params: {
      componentType?: string;
      dataIndex?: number;
      seriesIndex?: number;
    }) => {
      if (
        params.componentType !== "series" ||
        params.dataIndex === undefined ||
        params.seriesIndex === undefined
      ) {
        return;
      }
      const filter = filters[params.dataIndex];
      const item = series[params.seriesIndex];
      if (filter === undefined || item?.statusId == null) {
        return;
      }
      navigate(
        testsHref({
          entityType,
          statusId: item.statusId,
          attributes: normalizeAttributes(filter.attributes),
          uniqueness: filter.uniqueness,
        }),
      );
    };
    chart.on("click", onClick);

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(element);

    return () => {
      observer.disconnect();
      chart.off("click", onClick);
      chart.dispose();
    };
  }, [entityType, filters, navigate, series, title]);

  if (series.length === 0) {
    return null;
  }

  return (
    <section className="tr-status-dynamics-chart">
      {showTitle ? (
        <h3 className="tr-status-dynamics-chart-title">
          {ENTITY_TYPE_LABELS[entityType]}
        </h3>
      ) : null}
      <div ref={containerRef} className="tr-status-dynamics-canvas" />
    </section>
  );
}

const createRenderer = (navigate: PluginHost["navigate"]) =>
  function StatusDynamicsRenderer({ widget }: WidgetRendererProps) {
    const filters = useMemo(() => filtersOf(widget.data), [widget.data]);
    const statuses = useMemo(
      () =>
        statusesOf(isRecord(widget.data) ? widget.data["statuses"] : undefined),
      [widget.data],
    );
    const statusGroups = useMemo(
      () =>
        statusGroupsOf(
          isRecord(widget.data) ? widget.data["statusGroups"] : undefined,
        ),
      [widget.data],
    );

    if (filters.length === 0 || !hasAnyCounts(filters)) {
      return (
        <p className="tr-status-dynamics-empty">No matching tests found.</p>
      );
    }

    const visibleEntityTypes = ENTITY_TYPES.filter(
      (entityType) =>
        seriesForEntityType(filters, entityType, statuses, statusGroups)
          .length > 0,
    );
    const showChartTitle = visibleEntityTypes.length > 1;

    return (
      <div className="tr-status-dynamics">
        {visibleEntityTypes.map((entityType) => (
          <EntityTypeChart
            key={entityType}
            entityType={entityType}
            title={widget.title}
            showTitle={showChartTitle}
            filters={filters}
            statuses={statuses}
            statusGroups={statusGroups}
            navigate={navigate}
          />
        ))}
      </div>
    );
  };

const createEditor = (TestFilterBar: ComponentType<TestFilterBarProps>) =>
  function StatusDynamicsEditor({
    widgetId,
    config,
    onChange,
    invalid,
  }: WidgetEditorProps) {
    const filters = normalizeFilters(config["filters"]);
    const rows =
      filters.length >= 2
        ? filters
        : [defaultNamedFilter("Filter 1"), defaultNamedFilter("Filter 2")];

    const write = (next: NamedTestFilter[]) => {
      onChange({ filters: next.map(toConfigFilter) });
    };

    const updateAt = (index: number, patch: Partial<NamedTestFilter>) => {
      write(
        rows.map((filter, current) =>
          current === index ? { ...filter, ...patch } : filter,
        ),
      );
    };

    const move = (index: number, delta: number) => {
      const target = index + delta;
      if (target < 0 || target >= rows.length) {
        return;
      }
      const next = [...rows];
      const [item] = next.splice(index, 1);
      if (item === undefined) {
        return;
      }
      next.splice(target, 0, item);
      write(next);
    };

    return (
      <div className="tr-status-dynamics-editor">
        {rows.map((filter, index) => {
          const nameId = `status-dynamics-filter-name-${widgetId}-${index}`;
          return (
            <div
              key={`${widgetId}-filter-${index}`}
              className="tr-status-dynamics-filter"
            >
              <div className="tr-status-dynamics-filter-header">
                <label htmlFor={nameId}>Name</label>
                <input
                  id={nameId}
                  value={filter.name}
                  aria-invalid={invalid}
                  onChange={(event) =>
                    updateAt(index, { name: event.target.value })
                  }
                />
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  Move left
                </button>
                <button
                  type="button"
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                >
                  Move right
                </button>
                <button
                  type="button"
                  disabled={rows.length <= 2}
                  onClick={() =>
                    write(rows.filter((_, current) => current !== index))
                  }
                >
                  Remove
                </button>
              </div>
              <TestFilterBar
                value={{
                  entityTypes: filter.entityTypes,
                  attributes: filter.attributes,
                  uniqueness: filter.uniqueness,
                }}
                uniquenessOptions={["testCaseId", "params", "overall"]}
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
        <button
          type="button"
          onClick={() => {
            const last = rows[rows.length - 1];
            write([
              ...rows,
              {
                ...defaultNamedFilter(`Filter ${rows.length + 1}`),
                entityTypes: last?.entityTypes ?? ["test"],
                uniqueness: last?.uniqueness ?? "params",
              },
            ]);
          }}
        >
          Add filter
        </button>
      </div>
    );
  };

export default defineUiPlugin({
  onload(ctx) {
    const typeId = "status-dynamics";
    ctx.registerWidgetRenderer(typeId, createRenderer(ctx.host.navigate));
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
      layout: { w: 8, h: 4 },
    });
  },
});
