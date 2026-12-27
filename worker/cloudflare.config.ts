import { bindings, defineConfig } from "cf/config";

export default defineConfig(({ mode }) => {
  const isDev = mode === "development";
  return {
    worker: {
      name: "journal-grid-mcp",
      entrypoint: "./index.ts",
      compatibilityDate: "2026-04-01",
      env: {
        WORKBENCH_URL: bindings.text(
          isDev ? "http://localhost:5173/" : "https://khemingkapat.github.io/journal-grid/",
        ),
        CONFIGS: bindings.kv({}),
      },
    },
  };
});
