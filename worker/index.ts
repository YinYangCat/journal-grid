import aiGuideMd from "../docs/AI_GUIDE.md?raw";
import gridFitDemoYaml from "../presets/grid-fit-demo.yaml?raw";
import hobonichi5YearYaml from "../presets/hobonichi-5year.yaml?raw";
import weeklySlimYaml from "../presets/weekly-slim.yaml?raw";
import stdComponentsYaml from "../std/components.yaml?raw";
import {
  type ConfigStore,
  handleMcpRequest,
  isValidShortId,
  saveValidatedConfig,
} from "../src/ai-service.js";
import { fetchGoogleCalendar } from "../src/ics-proxy.js";
import { parseStdComponentsYaml, registerStdComponents } from "../src/std.js";

registerStdComponents(parseStdComponentsYaml(stdComponentsYaml));

export interface Env {
  CONFIGS: KVNamespace;
  WORKBENCH_URL?: string;
}

const DEFAULT_WORKBENCH_URL = "https://khemingkapat.github.io/journal-grid/";

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(request),
    },
  });
}

function makeKvStore(kv: KVNamespace): ConfigStore {
  return {
    async get(id: string): Promise<string | null> {
      return kv.get(`cfg:${id}`, "text");
    },
    async put(id: string, yaml: string, ttlSeconds: number): Promise<void> {
      await kv.put(`cfg:${id}`, yaml, { expirationTtl: ttlSeconds });
    },
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const workbenchUrl = env.WORKBENCH_URL?.trim() || DEFAULT_WORKBENCH_URL;
    const store = makeKvStore(env.CONFIGS);

    // Health / discovery endpoint
    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return jsonResponse(request, {
        ok: true,
        service: "journal-grid-mcp",
        mcp: "/mcp",
        workbench: workbenchUrl,
      });
    }

    // Streamable HTTP MCP endpoint
    if (url.pathname === "/mcp") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed. Send MCP JSON-RPC requests via POST /mcp.", {
          status: 405,
          headers: { Allow: "POST, OPTIONS", ...corsHeaders(request) },
        });
      }

      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return jsonResponse(
          request,
          { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON." } },
          400,
        );
      }

      const result = await handleMcpRequest(rawBody, {
        store,
        workbenchUrl,
        guideMarkdown: aiGuideMd,
        presets: {
          "weekly-slim": weeklySlimYaml,
          "hobonichi-5year": hobonichi5YearYaml,
          "grid-fit-demo": gridFitDemoYaml,
        },
      });

      if (result.status === 202) {
        return new Response(null, { status: 202, headers: corsHeaders(request) });
      }
      return jsonResponse(request, result.body, result.status);
    }

    // REST API: Fetch a Google Calendar .ics link, which browsers block with CORS.
    // The link comes in the POST body because secret links must not end up in request logs.
    if (url.pathname === "/api/ics" && request.method === "POST") {
      const calendar = await fetchGoogleCalendar(await request.text());
      if (!calendar.ok) {
        return jsonResponse(request, { ok: false, error: calendar.error }, calendar.status);
      }
      return new Response(calendar.body, {
        status: 200,
        headers: {
          "Content-Type": "text/calendar; charset=utf-8",
          "Cache-Control": "no-store",
          ...corsHeaders(request),
        },
      });
    }

    // REST API: Save validated YAML and get a short ID
    if (url.pathname === "/api/configs" && request.method === "POST") {
      let yamlText = "";
      const contentType = request.headers.get("Content-Type") ?? "";
      if (contentType.includes("application/json")) {
        try {
          const body = (await request.json()) as { yaml?: unknown };
          yamlText = typeof body.yaml === "string" ? body.yaml : "";
        } catch {
          return jsonResponse(request, { ok: false, error: "Invalid JSON body." }, 400);
        }
      } else {
        yamlText = await request.text();
      }

      const saved = await saveValidatedConfig(store, workbenchUrl, yamlText);
      if (!saved.ok) {
        const status = saved.code === "too_large" ? 413 : 400;
        return jsonResponse(request, saved, status);
      }
      return jsonResponse(request, saved, 201);
    }

    // REST API: Fetch saved YAML by short ID
    const match = /^\/api\/configs\/([a-z0-9]{6,16})$/i.exec(url.pathname);
    if (match && request.method === "GET") {
      const id = match[1]!.toLowerCase();
      if (!isValidShortId(id)) {
        return jsonResponse(request, { ok: false, error: "Invalid config ID." }, 400);
      }
      const yamlText = await store.get(id);
      if (!yamlText) {
        return jsonResponse(request, { ok: false, error: "Config not found or expired." }, 404);
      }
      return new Response(yamlText, {
        status: 200,
        headers: {
          "Content-Type": "text/yaml; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          ...corsHeaders(request),
        },
      });
    }

    return jsonResponse(request, { ok: false, error: "Not found." }, 404);
  },
};
