import type { EntityType } from "@total-report/widget-plugin-api";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  ToolboxComponent,
  TooltipComponent,
} from "echarts/components";
import { init, use, type EChartsType } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import type {
  DynamicsFilterData,
  StatusGroupMeta,
  StatusMeta,
} from "./data.js";

use([
  LineChart,
  GridComponent,
  LegendComponent,
  ToolboxComponent,
  TooltipComponent,
  CanvasRenderer,
]);

const GROUP_ORDER = ["PS", "FL", "SK"];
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

const rank = (order: string[], id: string | null): number => {
  if (id === null) {
    return order.length + 1;
  }
  const index = order.indexOf(id);
  return index === -1 ? order.length : index;
};

export const createChart = (element: HTMLElement): EChartsType =>
  init(element, undefined, { renderer: "canvas" });

const statusKey = (statusId: string | null): string => statusId ?? "";

export type ChartSeries = {
  statusId: string | null;
  name: string;
  color: string;
  data: number[];
};

export const seriesForEntityType = (
  filters: DynamicsFilterData[],
  entityType: EntityType,
  statuses: StatusMeta[],
  statusGroups: StatusGroupMeta[],
): ChartSeries[] => {
  const statusById = new Map(statuses.map((status) => [status.id, status]));
  const groupById = new Map(statusGroups.map((group) => [group.id, group]));
  const keys = new Map<string, string | null>();

  for (const filter of filters) {
    for (const row of filter.counts) {
      if (row.entityType !== entityType) {
        continue;
      }
      keys.set(statusKey(row.statusId), row.statusId);
    }
  }

  const series: ChartSeries[] = [];
  for (const statusId of keys.values()) {
    const meta = statusId === null ? undefined : statusById.get(statusId);
    const group = meta !== undefined ? groupById.get(meta.groupId) : undefined;
    series.push({
      statusId,
      name: meta?.title ?? (statusId === null ? "No status" : statusId),
      color: meta?.color ?? group?.color ?? FALLBACK_COLOR,
      data: filters.map((filter) => {
        const match = filter.counts.find(
          (row) => row.entityType === entityType && row.statusId === statusId,
        );
        return match?.count ?? 0;
      }),
    });
  }

  series.sort((left, right) => {
    const leftMeta =
      left.statusId === null ? undefined : statusById.get(left.statusId);
    const rightMeta =
      right.statusId === null ? undefined : statusById.get(right.statusId);
    const groupDelta =
      rank(GROUP_ORDER, leftMeta?.groupId ?? null) -
      rank(GROUP_ORDER, rightMeta?.groupId ?? null);
    if (groupDelta !== 0) {
      return groupDelta;
    }
    return (
      rank(STATUS_ORDER, left.statusId) - rank(STATUS_ORDER, right.statusId)
    );
  });

  return series;
};

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const cellValue = (value: unknown): string => {
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "string") {
    return escapeHtml(value);
  }
  return "";
};

const dataViewTable = (option: {
  xAxis?: Array<{ data?: unknown[] }> | { data?: unknown[] };
  series?: Array<{ name?: unknown; data?: unknown[] }>;
}): string => {
  const axis = Array.isArray(option.xAxis) ? option.xAxis[0] : option.xAxis;
  const categories = Array.isArray(axis?.data) ? axis.data : [];
  const series = Array.isArray(option.series) ? option.series : [];
  const header = [
    "<th>Status</th>",
    ...categories.map((category) => `<th>${cellValue(category)}</th>`),
  ].join("");
  const rows = series.map((item) => {
    const name = typeof item.name === "string" ? item.name : "";
    const data = Array.isArray(item.data) ? item.data : [];
    const cells = categories.map(
      (_, index) => `<td>${cellValue(data[index])}</td>`,
    );
    return `<tr><th>${escapeHtml(name)}</th>${cells.join("")}</tr>`;
  });
  const totals = categories.map((_, index) => {
    const total = series.reduce((sum, item) => {
      const value = Array.isArray(item.data) ? item.data[index] : 0;
      return sum + (typeof value === "number" ? value : 0);
    }, 0);
    return `<td>${total}</td>`;
  });
  return `<div class="tr-status-dynamics-table-wrap"><table class="tr-status-dynamics-table"><thead><tr>${header}</tr></thead><tbody>${rows.join("")}<tr><th>Total</th>${totals.join("")}</tr></tbody></table></div>`;
};

export const stackedAreaOption = (options: {
  title: string;
  categories: string[];
  series: ChartSeries[];
}) => ({
  animation: false,
  color: options.series.map((item) => item.color),
  tooltip: {
    trigger: "axis" as const,
    // Widget tiles clip overflow; keep the axis tooltip above the header
    // and inside the chart so it is not cut off by the page.
    appendTo: "body",
    confine: true,
  },
  legend: {
    type: "scroll" as const,
    bottom: 0,
  },
  toolbox: {
    top: 0,
    right: 0,
    padding: 0,
    itemSize: 15,
    itemGap: 8,
    // The hover caption is drawn under the icon and mixes with the plot grid.
    showTitle: false,
    feature: {
      dataView: {
        readOnly: true,
        lang: ["Data view", "Close", "Refresh"],
        optionToContent: dataViewTable,
      },
      saveAsImage: {
        type: "png" as const,
        name: options.title.length > 0 ? options.title : "status-dynamics",
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      },
    },
  },
  grid: {
    left: 40,
    right: 24,
    // Icons sit in the top band; keep the plot width independent of the toolbox.
    top: 32,
    bottom: 56,
  },
  xAxis: {
    type: "category" as const,
    // Keep end symbols inside the grid; otherwise axis hover misses them.
    boundaryGap: true,
    data: options.categories,
  },
  yAxis: {
    type: "value" as const,
    minInterval: 1,
  },
  series: options.series.map((item) => ({
    name: item.name,
    type: "line" as const,
    stack: "total",
    areaStyle: {},
    showSymbol: true,
    symbolSize: 8,
    emphasis: { focus: "series" as const },
    data: item.data,
  })),
});
