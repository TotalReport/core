import {
  defineUiPlugin,
  type EntityType,
  type StatusCountsSectionProps,
  type TestStatusCount,
  type WidgetRendererProps,
} from "@total-report/widget-plugin-api";
import type { ComponentType } from "react";
import { isRecord, normalizeAttributes, normalizeUniqueness } from "./config.js";
import "./ui.css";

const ENTITY_TYPES: EntityType[] = ["test", "beforeTest", "afterTest"];

const countsOf = (data: unknown): TestStatusCount[] => {
  if (isRecord(data) && Array.isArray(data["counts"])) {
    return data["counts"] as TestStatusCount[];
  }
  return Array.isArray(data) ? (data as TestStatusCount[]) : [];
};

const createRenderer = (
  StatusCountsSection: ComponentType<StatusCountsSectionProps>,
) =>
  function StatusCountsRenderer({ widget }: WidgetRendererProps) {
    const counts = countsOf(widget.data);
    if (counts.length === 0) {
      return <p className="tr-status-counts-empty">No matching tests found.</p>;
    }
    // Filters stored with the data are already resolved; config may still
    // contain ${var} placeholders.
    const source = isRecord(widget.data) ? widget.data : widget.config;
    const filter = {
      attributes: normalizeAttributes(source["attributes"]),
      uniqueness: normalizeUniqueness(source["uniqueness"]),
    };
    return (
      <div className="tr-status-counts">
        {ENTITY_TYPES.map((entityType) => {
          const rows = counts.filter((row) => row.entityType === entityType);
          if (rows.length === 0) {
            return null;
          }
          return (
            <StatusCountsSection
              key={entityType}
              entityType={entityType}
              counts={rows}
              filter={filter}
            />
          );
        })}
      </div>
    );
  };

export default defineUiPlugin({
  onload(ctx) {
    const typeId = "unique-test-status-counts";
    ctx.registerWidgetRenderer(
      typeId,
      createRenderer(ctx.host.components.StatusCountsSection),
    );
    ctx.registerWidgetDefaults(typeId, {
      config: { entityTypes: ["test"], attributes: [], uniqueness: "params" },
      layout: { w: 6, h: 3 },
    });
  },
});
