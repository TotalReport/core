import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "./openapi/openapi.yaml",
  output: {
    path: "./src/generated",
    // NodeNext requires explicit extensions on relative imports.
    importFileExtension: ".js",
  },
  plugins: [
    "@hey-api/typescript",
    "@hey-api/sdk",
    "zod",
    {
      name: "@tanstack/react-query",
      queryOptions: true,
      mutationOptions: true,
    },
  ],
});
