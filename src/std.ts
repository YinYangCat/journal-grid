import { parse as parseYaml } from "yaml";
import type { ComponentDefConfig } from "./schema.js";

let cachedStdComponents: Record<string, ComponentDefConfig> | null = null;

/**
 * Parses a YAML string containing a top-level `components:` map (e.g. `std/components.yaml`).
 */
export function parseStdComponentsYaml(yamlText: string): Record<string, ComponentDefConfig> {
  const parsed = parseYaml(yamlText, { merge: true }) as
    | { components?: Record<string, ComponentDefConfig> }
    | null;
  if (!parsed || typeof parsed !== "object" || !parsed.components || typeof parsed.components !== "object") {
    return {};
  }
  return parsed.components;
}

/**
 * Registers the standard component registry explicitly (used by Vite browser builds via `?raw`).
 */
export function registerStdComponents(components: Record<string, ComponentDefConfig>): void {
  cachedStdComponents = { ...components };
}

/**
 * Returns the default `std.*` component definitions.
 *
 * - In browser/Vite builds, returns components registered via `registerStdComponents`.
 * - In Node.js runtimes, lazily reads `std/components.yaml` via `process.getBuiltinModule`
 *   so no static `node:*` imports are emitted into browser bundles.
 */
export function getStdComponents(): Record<string, ComponentDefConfig> {
  if (cachedStdComponents !== null) {
    return cachedStdComponents;
  }

  const proc =
    typeof process !== "undefined"
      ? (process as unknown as { getBuiltinModule?: (id: string) => unknown })
      : undefined;

  if (proc && typeof proc.getBuiltinModule === "function") {
    const fs = proc.getBuiltinModule("node:fs") as
      | { existsSync(p: string): boolean; readFileSync(p: string, enc: "utf8"): string }
      | undefined;
    const pathMod = proc.getBuiltinModule("node:path") as
      | { dirname(p: string): string; resolve(...p: string[]): string }
      | undefined;
    const urlMod = proc.getBuiltinModule("node:url") as
      | { fileURLToPath(u: string): string }
      | undefined;

    if (fs && pathMod && urlMod) {
      const here = pathMod.dirname(urlMod.fileURLToPath(import.meta.url));
      const candidates = [
        pathMod.resolve(here, "../std/components.yaml"),
        pathMod.resolve(here, "../../std/components.yaml"),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          cachedStdComponents = parseStdComponentsYaml(fs.readFileSync(candidate, "utf8"));
          return cachedStdComponents;
        }
      }
    }
  }

  return {};
}
