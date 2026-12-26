import path from "node:path";
import { defineConfig, type Plugin } from "vite";

function icsDevProxyPlugin(): Plugin {
  return {
    name: "ics-dev-proxy",
    configureServer(server) {
      server.middlewares.use("/api/ics", async (req, res) => {
        try {
          const reqUrl = new URL(req.url ?? "", "http://localhost");
          const target = reqUrl.searchParams.get("url") ?? "";
          let parsed: URL;
          try {
            parsed = new URL(target);
          } catch {
            res.statusCode = 400;
            res.end("Invalid URL");
            return;
          }
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            res.statusCode = 400;
            res.end("Only http(s) URLs are allowed");
            return;
          }
          const host = parsed.hostname.toLowerCase();
          if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
            res.statusCode = 403;
            res.end("Localhost URLs are blocked");
            return;
          }
          const upstream = await fetch(parsed.href);
          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.end(`Upstream returned HTTP ${upstream.status}`);
            return;
          }
          const text = await upstream.text();
          res.setHeader("Content-Type", "text/calendar; charset=utf-8");
          res.end(text);
        } catch (err) {
          res.statusCode = 502;
          res.end(err instanceof Error ? err.message : String(err));
        }
      });
    },
  };
}

export default defineConfig({
  root: path.resolve(import.meta.dirname, "web"),
  base: "./",
  publicDir: path.resolve(import.meta.dirname, "assets"),
  plugins: [icsDevProxyPlugin()],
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
