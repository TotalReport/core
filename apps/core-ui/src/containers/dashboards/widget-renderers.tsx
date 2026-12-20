import type { DashboardWidget } from '@total-report/core-contract/client';
import { Component, type ReactNode } from 'react';
import { useWidgetRenderer } from '@/plugins/registry.js';

export function DashboardWidgetBody({
  widget,
  variables,
}: {
  widget: DashboardWidget;
  variables?: Record<string, unknown>;
}) {
  const Renderer = useWidgetRenderer(widget.typeId);

  if (widget.calculationStatus === 'failed') {
    return (
      <p className="text-sm text-destructive">
        {widget.calculationError ?? 'Calculation failed.'}
      </p>
    );
  }

  if (widget.data === null || widget.data === undefined) {
    return (
      <p className="text-sm text-muted-foreground">
        No calculated data yet. Use Recalc to compute this widget.
      </p>
    );
  }

  if (Renderer === undefined) {
    return (
      <pre className="overflow-auto text-xs text-muted-foreground">
        {JSON.stringify(widget.data, null, 2)}
      </pre>
    );
  }

  return (
    <RendererBoundary key={widget.calculatedTimestamp ?? undefined}>
      <Renderer
        widget={{
          id: widget.id,
          typeId: widget.typeId,
          title: widget.title,
          config: widget.config,
          data: widget.data,
          calculatedTimestamp: widget.calculatedTimestamp ?? undefined,
        }}
        variables={variables ?? {}}
      />
    </RendererBoundary>
  );
}

/** Keeps a failing plugin renderer from breaking the dashboard. */
class RendererBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error !== null) {
      return (
        <p className="text-sm text-destructive">
          The widget failed to render: {this.state.error.message}
        </p>
      );
    }
    return this.props.children;
  }
}
