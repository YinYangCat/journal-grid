import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: path.resolve(import.meta.dirname, "web"),
  base: "./",
  publicDir: path.resolve(import.meta.dirname, "assets"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist-web"),
    emptyOutDir: true,
    target: "es2022",
  },
  worker: {
    format: "es",
  },
  optimizeDeps: {
    exclude: [
      "@myriaddreamin/typst-ts-web-compiler",
      "@myriaddreamin/typst-ts-renderer",
    ],
  },
});
