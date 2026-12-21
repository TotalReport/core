import {
  defineUiPlugin,
  type WidgetEditorProps,
  type WidgetRendererProps,
} from "@total-report/widget-plugin-api";
import Markdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import "./ui.css";

const contentOf = (value: unknown): string =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  typeof (value as { content?: unknown }).content === "string"
    ? (value as { content: string }).content
    : "";

function TextRenderer({ widget }: WidgetRendererProps) {
  const content = contentOf(widget.data);
  if (content.trim().length === 0) {
    return <p className="tr-text-empty">No content yet.</p>;
  }
  return (
    <div className="tr-text-markdown">
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
        {content}
      </Markdown>
    </div>
  );
}

function TextEditor({ widgetId, config, onChange, invalid }: WidgetEditorProps) {
  const id = `text-widget-content-${widgetId}`;
  return (
    <div className="tr-text-editor">
      <label htmlFor={id}>Content (Markdown)</label>
      <textarea
        id={id}
        value={contentOf(config)}
        onChange={(event) => onChange({ content: event.target.value })}
        aria-invalid={invalid}
      />
    </div>
  );
}

export default defineUiPlugin({
  onload(ctx) {
    ctx.registerWidgetRenderer("text", TextRenderer);
    ctx.registerWidgetEditor("text", TextEditor);
    ctx.registerWidgetDefaults("text", {
      title: "",
      config: { content: "" },
      layout: { w: 6, h: 2 },
    });
  },
});
