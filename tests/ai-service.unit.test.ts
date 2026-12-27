import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  type ConfigStore,
  MAX_YAML_BYTES,
  buildPreviewUrl,
  handleMcpRequest,
  isValidShortId,
  saveValidatedConfig,
  validateYamlConfig,
} from "../src/ai-service.js";

const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const WEEKLY_SLIM_YAML = fs.readFileSync(
  path.join(REPO_ROOT, "presets", "weekly-slim.yaml"),
  "utf8",
);
const HOBONICHI_5YEAR_YAML = fs.readFileSync(
  path.join(REPO_ROOT, "presets", "hobonichi-5year.yaml"),
  "utf8",
);
const GRID_FIT_DEMO_YAML = fs.readFileSync(
  path.join(REPO_ROOT, "presets", "grid-fit-demo.yaml"),
  "utf8",
);
const AI_GUIDE_MD = fs.readFileSync(path.join(REPO_ROOT, "docs", "AI_GUIDE.md"), "utf8");
const WORKBENCH_URL = "https://khemingkapat.github.io/journal-grid/";

function createMemoryStore(): { store: ConfigStore; map: Map<string, { yaml: string; ttl: number }> } {
  const map = new Map<string, { yaml: string; ttl: number }>();
  return {
    map,
    store: {
      async get(id: string): Promise<string | null> {
        return map.get(id)?.yaml ?? null;
      },
      async put(id: string, yaml: string, ttlSeconds: number): Promise<void> {
        map.set(id, { yaml, ttl: ttlSeconds });
      },
    },
  };
}

test("validateYamlConfig accepts all v2 presets and produces summaries", () => {
  const res = validateYamlConfig(WEEKLY_SLIM_YAML);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.summary.paper, "slim-tall");
  assert.equal(res.summary.year, 2027);
  assert.ok(res.summary.total_pages > 100);
  assert.ok(res.summary.sample_page_names.length > 0);

  const fiveYear = validateYamlConfig(HOBONICHI_5YEAR_YAML);
  assert.equal(fiveYear.ok, true);
  if (!fiveYear.ok) return;
  assert.ok(fiveYear.summary.total_pages >= 365);

  const gridFit = validateYamlConfig(GRID_FIT_DEMO_YAML);
  assert.equal(gridFit.ok, true);
  if (!gridFit.ok) return;
  assert.ok(Array.isArray(gridFit.summary.warnings));
});

test("validateYamlConfig rejects empty, oversized, syntax-broken, and invalid schema configs", () => {
  const empty = validateYamlConfig("");
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.code, "invalid_yaml");

  const huge = validateYamlConfig("a".repeat(MAX_YAML_BYTES + 1));
  assert.equal(huge.ok, false);
  if (!huge.ok) assert.equal(huge.code, "too_large");

  const brokenSyntax = validateYamlConfig("calendar:\n  year: [unclosed");
  assert.equal(brokenSyntax.ok, false);
  if (!brokenSyntax.ok) assert.equal(brokenSyntax.code, "invalid_yaml");

  const badSchema = validateYamlConfig(`
calendar:
  year: 2027
pages:
  - name: Bad
    page:
      texts:
        - text: "oops"
          x_align: 2.5
`);
  assert.equal(badSchema.ok, false);
  if (!badSchema.ok) {
    assert.equal(badSchema.code, "invalid_config");
    assert.match(badSchema.error, /x_align/i);
  }
});

test("saveValidatedConfig stores YAML with 30-day TTL and builds clean preview URL", async () => {
  const { store, map } = createMemoryStore();
  const saved = await saveValidatedConfig(store, WORKBENCH_URL, WEEKLY_SLIM_YAML);
  assert.equal(saved.ok, true);
  if (!saved.ok) return;

  assert.equal(isValidShortId(saved.id), true);
  assert.equal(saved.preview_url, buildPreviewUrl(WORKBENCH_URL, saved.id));
  assert.equal(map.get(saved.id)?.yaml, WEEKLY_SLIM_YAML);
  assert.equal(map.get(saved.id)?.ttl, 30 * 24 * 60 * 60);
});

test("MCP Streamable HTTP flow: initialize, tools/list, get_guide, get_preset, validate_and_preview, get_config", async () => {
  const { store } = createMemoryStore();
  const ctx = {
    store,
    workbenchUrl: WORKBENCH_URL,
    guideMarkdown: AI_GUIDE_MD,
    presets: { "weekly-slim": WEEKLY_SLIM_YAML },
  };

  // initialize
  const initRes = await handleMcpRequest(
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } },
    ctx,
  );
  assert.equal(initRes.status, 200);
  const initBody = initRes.body as { result: { serverInfo: { name: string }; protocolVersion: string } };
  assert.equal(initBody.result.serverInfo.name, "journal-grid-mcp");
  assert.equal(initBody.result.protocolVersion, "2025-03-26");

  // notifications/initialized
  const notifRes = await handleMcpRequest(
    { jsonrpc: "2.0", method: "notifications/initialized" },
    ctx,
  );
  assert.equal(notifRes.status, 202);

  // tools/list
  const listRes = await handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" }, ctx);
  const tools = (listRes.body as { result: { tools: Array<{ name: string }> } }).result.tools;
  assert.deepEqual(
    tools.map((t) => t.name),
    ["get_guide", "get_preset", "validate_and_preview", "get_config"],
  );

  // get_guide
  const guideRes = await handleMcpRequest(
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_guide", arguments: {} } },
    ctx,
  );
  const guideText = (guideRes.body as { result: { content: Array<{ text: string }> } }).result
    .content[0]!.text;
  assert.match(guideText, /validate_and_preview/);
  assert.match(guideText, /JournalGrid/i);

  // get_preset (valid & unknown)
  const presetRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "get_preset", arguments: { name: "weekly-slim" } },
    },
    ctx,
  );
  const presetText = (presetRes.body as { result: { content: Array<{ text: string }> } }).result
    .content[0]!.text;
  assert.equal(presetText, WEEKLY_SLIM_YAML);

  const badPresetRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "get_preset", arguments: { name: "does-not-exist" } },
    },
    ctx,
  );
  assert.equal((badPresetRes.body as { result: { isError?: boolean } }).result.isError, true);

  // validate_and_preview (invalid returns isError: true for AI self-repair)
  const invalidRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "validate_and_preview", arguments: { yaml: "paper:\n  preset: nope\n" } },
    },
    ctx,
  );
  const invalidPayload = (invalidRes.body as { result: { isError?: boolean; content: Array<{ text: string }> } })
    .result;
  assert.equal(invalidPayload.isError, true);
  assert.match(invalidPayload.content[0]!.text, /Validation failed/);

  // validate_and_preview (valid returns preview URL + Config ID)
  const validRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: { name: "validate_and_preview", arguments: { yaml: WEEKLY_SLIM_YAML } },
    },
    ctx,
  );
  const validText = (validRes.body as { result: { content: Array<{ text: string }> } }).result
    .content[0]!.text;
  const idMatch = /Config ID:\s+([a-z0-9]+)/.exec(validText);
  assert.ok(idMatch, `Expected Config ID in response: ${validText}`);
  const id = idMatch[1]!;
  assert.match(validText, new RegExp(`Preview URL: https://khemingkapat\\.github\\.io/journal-grid/\\?id=${id}`));

  // get_config roundtrip
  const getRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "get_config", arguments: { id } },
    },
    ctx,
  );
  const fetchedYaml = (getRes.body as { result: { content: Array<{ text: string }> } }).result
    .content[0]!.text;
  assert.equal(fetchedYaml, WEEKLY_SLIM_YAML);

  // get_config missing
  const missingRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "get_config", arguments: { id: "zzzz9999" } },
    },
    ctx,
  );
  assert.equal((missingRes.body as { result: { isError?: boolean } }).result.isError, true);
});
