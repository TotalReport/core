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
    // The hover caption is drawn under the icon and mixes with the plot grid.
    showTitle: false,
    feature: {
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
    // Icon is 15px; leave a small gap so it does not sit on the plot.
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
