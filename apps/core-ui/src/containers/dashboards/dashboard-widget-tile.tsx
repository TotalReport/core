import type { DashboardWidget } from '@total-report/core-contract/client';
import { Loader2, MoreHorizontal } from 'lucide-react';
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/button.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu.js';
import { Input } from '@/components/ui/input.js';
import { Label } from '@/components/ui/label.js';
import {
  mutationErrorMessage,
  parseAndValidateJsonObject,
} from '@/lib/json-schema-validate.js';
import { cn } from '@/lib/utils.js';
import {
  clampLayoutH,
  clampLayoutW,
  LAYOUT_W_MAX,
  ROW_HEIGHT_REM,
  widgetSpanClassName,
} from './widget-layout.js';
import { DashboardWidgetBody } from './widget-renderers.jsx';

export function DashboardWidgetTile({
  widget,
  variables,
  configSchema,
  editing,
  onEditingChange,
  onSave,
  onRecalculate,
  onToggleDisabled,
  onDelete,
  onMoveUp,
  onMoveDown,
  onResize,
  canMoveUp,
  canMoveDown,
  recalculating,
  saving,
}: {
  widget: DashboardWidget;
  variables?: Record<string, unknown>;
  configSchema?: Record<string, unknown>;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onSave: (patch: {
    title: string;
    config: Record<string, unknown>;
  }) => Promise<void>;
  onRecalculate: () => void;
  onToggleDisabled: () => void;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onResize?: (size: {
    layoutW: number;
    layoutH: number;
  }) => void | Promise<unknown>;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  recalculating?: boolean;
  saving?: boolean;
}) {
  const tileRef = useRef<HTMLDivElement>(null);
  const isTextWidget = widget.typeId === 'text';
  const [titleDraft, setTitleDraft] = useState(widget.title);
  const [contentDraft, setContentDraft] = useState(
    textContentFromConfig(widget.config),
  );
  const [configDraft, setConfigDraft] = useState(
    JSON.stringify(widget.config, null, 2),
  );
  const [editError, setEditError] = useState<string | null>(null);
  const [previewW, setPreviewW] = useState<number | null>(null);
  const [previewH, setPreviewH] = useState<number | null>(null);

  useEffect(() => {
    if (editing) {
      setTitleDraft(widget.title);
      setContentDraft(textContentFromConfig(widget.config));
      setConfigDraft(JSON.stringify(widget.config, null, 2));
      setEditError(null);
    }
  }, [editing, widget.id, widget.title, widget.config]);

  const cancelEdit = () => {
    setTitleDraft(widget.title);
    setContentDraft(textContentFromConfig(widget.config));
    setConfigDraft(JSON.stringify(widget.config, null, 2));
    setEditError(null);
    onEditingChange(false);
  };

  const saveEdit = async () => {
    const title = titleDraft.trim();
    const validated = isTextWidget
      ? parseAndValidateJsonObject(
          JSON.stringify({ content: contentDraft }),
          configSchema,
        )
      : parseAndValidateJsonObject(configDraft, configSchema);
    if (!validated.ok) {
      setEditError(validated.error);
      return;
    }
    try {
      setEditError(null);
      await onSave({ title, config: validated.value });
      onEditingChange(false);
    } catch (error) {
      setEditError(mutationErrorMessage(error));
    }
  };

  const hasTitle = widget.title.trim().length > 0;

  const layoutW = previewW ?? widget.layoutW;
  const layoutH = previewH ?? widget.layoutH;

  // Drop optimistic size once props catch up (clearing on pointer-up blinks the old size).
  useEffect(() => {
    if (previewW !== null && previewW === widget.layoutW) {
      setPreviewW(null);
    }
  }, [widget.layoutW, previewW]);

  useEffect(() => {
    if (previewH !== null && previewH === widget.layoutH) {
      setPreviewH(null);
    }
  }, [widget.layoutH, previewH]);

  const startResize = (
    axis: 'w' | 'h' | 'both',
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (onResize === undefined || editing) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    handle.setPointerCapture(pointerId);

    const startX = event.clientX;
    const startY = event.clientY;
    const startW = layoutW;
    const startH = layoutH;
    const tile = tileRef.current;
    if (tile === null) {
      return;
    }
    const grid = tile.parentElement;
    const gridWidth = grid?.clientWidth ?? tile.clientWidth;
    // Use md (12-col) column width for snap while resizing on desktop-sized grids.
    const cols =
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 768px)').matches
        ? 12
        : typeof window !== 'undefined' &&
            window.matchMedia('(min-width: 640px)').matches
          ? 6
          : 1;
    const colWidth = gridWidth / cols;
    const rootFontPx =
      typeof window !== 'undefined'
        ? Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
        : 16;
    // layoutH maps to min-height steps (not grid row spans).
    const rowStridePx = ROW_HEIGHT_REM * rootFontPx;

    let lastX = startX;
    let lastY = startY;
    let finished = false;

    const sizeFromPoint = (clientX: number, clientY: number) => {
      let nextW = startW;
      let nextH = startH;
      if (axis === 'w' || axis === 'both') {
        const deltaCols = clientX - startX;
        // Scale delta to 12-col units: on a 6-col grid, one visual col ≈ 2 layout units.
        const layoutDelta =
          cols === 12
            ? deltaCols / colWidth
            : cols === 6
              ? (deltaCols / colWidth) * 2
              : (deltaCols / Math.max(colWidth, 1)) * LAYOUT_W_MAX;
        nextW = clampLayoutW(startW + layoutDelta);
      }
      if (axis === 'h' || axis === 'both') {
        const deltaRows = (clientY - startY) / rowStridePx;
        nextH = clampLayoutH(startH + deltaRows);
      }
      return { nextW, nextH };
    };

    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) {
        return;
      }
      lastX = moveEvent.clientX;
      lastY = moveEvent.clientY;
      const { nextW, nextH } = sizeFromPoint(lastX, lastY);
      if (axis === 'w' || axis === 'both') {
        setPreviewW(nextW);
      }
      if (axis === 'h' || axis === 'both') {
        setPreviewH(nextH);
      }
    };

    const finish = (clientX: number, clientY: number) => {
      if (finished) {
        return;
      }
      finished = true;
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      handle.removeEventListener('lostpointercapture', onLostCapture);
      if (handle.hasPointerCapture(pointerId)) {
        handle.releasePointerCapture(pointerId);
      }
      const { nextW, nextH } = sizeFromPoint(clientX, clientY);
      if (axis === 'w' || axis === 'both') {
        setPreviewW(nextW);
      }
      if (axis === 'h' || axis === 'both') {
        setPreviewH(nextH);
      }
      if (nextW !== widget.layoutW || nextH !== widget.layoutH) {
        void Promise.resolve(
          onResize({ layoutW: nextW, layoutH: nextH }),
        ).catch(() => {
          setPreviewW(null);
          setPreviewH(null);
        });
      }
    };

    const onEnd = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) {
        return;
      }
      finish(endEvent.clientX, endEvent.clientY);
    };

    const onLostCapture = (lostEvent: PointerEvent) => {
      if (lostEvent.pointerId !== pointerId) {
        return;
      }
      // Touch often ends via lostpointercapture / cancel without a reliable up point.
      finish(lastX, lastY);
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
    handle.addEventListener('lostpointercapture', onLostCapture);
  };

  return (
    <div
      ref={tileRef}
      className={cn(
        'relative flex min-h-0 flex-col overflow-hidden rounded-lg border bg-background',
        widgetSpanClassName(layoutW),
        widget.disabled && !editing && 'opacity-60',
        editing && 'ring-2 ring-ring/40',
      )}
      style={{
        // layoutH is a minimum; content (e.g. status counts) can grow the tile.
        minHeight: `${layoutH * ROW_HEIGHT_REM}rem`,
      }}
    >
      <div
        className={cn(
          'flex gap-1.5 border-b px-2 py-1',
          // Date-only header: align with the ⋯ control instead of sitting at the top.
          !editing && !hasTitle ? 'items-center' : 'items-start',
        )}
      >
        <div className="min-w-0 flex-1">
          {editing ? (
            <div>
              <Label htmlFor={`widget-title-${widget.id}`} className="sr-only">
                Widget title
              </Label>
              <Input
                id={`widget-title-${widget.id}`}
                value={titleDraft}
                onChange={event => {
                  setTitleDraft(event.target.value);
                  setEditError(null);
                }}
                className="h-6 text-xs"
              />
            </div>
          ) : (
            <>
              {(hasTitle || widget.isCalculating || recalculating) && (
                <div className="flex min-w-0 items-center gap-1.5">
                  {(widget.isCalculating || recalculating) && (
                    <Loader2
                      className="size-3 shrink-0 animate-spin text-muted-foreground"
                      aria-label="Calculating"
                    />
                  )}
                  {hasTitle && (
                    <div className="truncate text-xs font-medium leading-4">
                      {widget.title}
                    </div>
                  )}
                </div>
              )}
              {widget.calculatedTimestamp && (
                <div
                  className={
                    hasTitle || widget.isCalculating || recalculating
                      ? 'text-[11px] leading-3.5 text-muted-foreground'
                      : 'text-[11px] leading-4 text-muted-foreground'
                  }
                >
                  {new Date(widget.calculatedTimestamp).toLocaleString()}
                </div>
              )}
            </>
          )}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-1">
          {editing ? (
            <>
              <Button
                type="button"
                size="xs"
                disabled={saving}
                onClick={() => void saveEdit()}
              >
                Save
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={saving}
                onClick={cancelEdit}
              >
                Cancel
              </Button>
            </>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Widget actions"
                >
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => onEditingChange(true)}>
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={recalculating || widget.isCalculating}
                  onSelect={onRecalculate}
                >
                  Recalculate
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!canMoveUp}
                  onSelect={() => onMoveUp?.()}
                >
                  Move up
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!canMoveDown}
                  onSelect={() => onMoveDown?.()}
                >
                  Move down
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onToggleDisabled}>
                  {widget.disabled ? 'Enable' : 'Disable'}
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      <div
        className={cn(
          'flex-1 p-2',
          // Edit mode: fill the min-height tile and scroll long editors.
          editing && 'flex min-h-0 flex-col overflow-auto',
        )}
      >
        {editing ? (
          <div className="flex min-h-28 flex-1 flex-col gap-2">
            {isTextWidget ? (
              <>
                <Label htmlFor={`widget-content-${widget.id}`}>
                  Content (Markdown)
                </Label>
                <textarea
                  id={`widget-content-${widget.id}`}
                  className="min-h-28 w-full flex-1 rounded-md border bg-background px-3 py-2 text-sm leading-relaxed"
                  value={contentDraft}
                  onChange={event => {
                    setContentDraft(event.target.value);
                    setEditError(null);
                  }}
                  aria-invalid={editError !== null}
                />
              </>
            ) : (
              <>
                <Label htmlFor={`widget-config-${widget.id}`}>
                  Config (JSON)
                </Label>
                <textarea
                  id={`widget-config-${widget.id}`}
                  className="min-h-28 w-full flex-1 rounded-md border bg-background px-3 py-2 font-mono text-xs"
                  value={configDraft}
                  onChange={event => {
                    setConfigDraft(event.target.value);
                    setEditError(null);
                  }}
                  aria-invalid={editError !== null}
                />
              </>
            )}
            {editError && (
              <p className="text-sm text-destructive" role="alert">
                {editError}
              </p>
            )}
          </div>
        ) : (
          <DashboardWidgetBody widget={widget} variables={variables} />
        )}
      </div>
      {!editing && onResize !== undefined && (
        <>
          <div
            className="absolute inset-y-2 right-0 z-10 w-3 touch-none cursor-ew-resize rounded-full hover:bg-primary/30"
            onPointerDown={event => startResize('w', event)}
            aria-hidden
          />
          <div
            className="absolute inset-x-2 bottom-0 z-10 h-3 touch-none cursor-ns-resize rounded-full hover:bg-primary/30"
            onPointerDown={event => startResize('h', event)}
            aria-hidden
          />
          <div
            className="absolute bottom-0 right-0 z-10 size-4 touch-none cursor-nwse-resize rounded-tl hover:bg-primary/40"
            onPointerDown={event => startResize('both', event)}
            aria-hidden
          />
        </>
      )}
    </div>
  );
}

const textContentFromConfig = (config: Record<string, unknown>): string =>
  typeof config.content === 'string' ? config.content : '';
