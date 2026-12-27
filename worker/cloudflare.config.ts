import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "journal-grid-mcp",
    entrypoint: "./index.ts",
    compatibilityDate: "2026-04-01",
    env: {
      WORKBENCH_URL: bindings.text("https://khemingkapat.github.io/journal-grid/"),
      CONFIGS: bindings.kv({}),
    },
  },
});
