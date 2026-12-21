import { defineWidgetPlugin } from "@total-report/widget-plugin-api";

export default defineWidgetPlugin({
  widgetTypes: {
    text: {
      title: "Text",
      configSchema: {
        type: "object",
        additionalProperties: false,
        required: ["content"],
        properties: {
          content: {
            type: "string",
            description: "Markdown or plain text shown in the widget.",
          },
        },
      },
      dataSchema: {
        type: "object",
        additionalProperties: false,
        required: ["content"],
        properties: {
          content: { type: "string" },
        },
      },
      async compute({ config }) {
        const content = config["content"];
        if (typeof content !== "string") {
          throw new Error('Text widget config requires string "content".');
        }
        return { content };
      },
    },
  },
});
