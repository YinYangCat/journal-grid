import {
  createTypstCompiler,
  createTypstRenderer,
  loadFonts,
  type TypstCompiler,
  type TypstRenderer,
} from "@myriaddreamin/typst.ts";

const FORMAT_VECTOR = 0;
const FORMAT_PDF = 1;
import compilerWasmUrl from "@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm?url";
import rendererWasmUrl from "@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm?url";

import mainTyp from "../templates/main.typ?raw";
import commonTyp from "../templates/modules/common.typ?raw";
import coverTyp from "../templates/modules/cover.typ?raw";
import monthlyCalendarTyp from "../templates/modules/monthly_calendar.typ?raw";
import monthlyTrackerTyp from "../templates/modules/monthly_tracker.typ?raw";
import notesTyp from "../templates/modules/notes.typ?raw";
import weeklyHobonichiTyp from "../templates/modules/weekly_hobonichi.typ?raw";
import yearlyTyp from "../templates/modules/yearly.typ?raw";

export type WorkerRequest =
  | { id: number; kind: "svg"; planJson: string; fontUrls: string[] }
  | { id: number; kind: "pdf"; planJson: string; fontUrls: string[] };

export type WorkerResponse =
  | { id: number; kind: "svg"; svg: string; elapsedMs: number }
  | { id: number; kind: "pdf"; pdf: Uint8Array; elapsedMs: number }
  | { id: number; kind: "error"; message: string };

const encoder = new TextEncoder();

let initPromise: Promise<{ compiler: TypstCompiler; renderer: TypstRenderer }> | null = null;

async function ensureReady(
  fontUrls: string[],
): Promise<{ compiler: TypstCompiler; renderer: TypstRenderer }> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const compiler = createTypstCompiler();
    await compiler.init({
      getModule: () => compilerWasmUrl,
      beforeBuild: [loadFonts(fontUrls, { assets: false })],
    });

    compiler.addSource("/main.typ", mainTyp);
    compiler.addSource("/modules/common.typ", commonTyp);
    compiler.addSource("/modules/cover.typ", coverTyp);
    compiler.addSource("/modules/yearly.typ", yearlyTyp);
    compiler.addSource("/modules/monthly_tracker.typ", monthlyTrackerTyp);
    compiler.addSource("/modules/monthly_calendar.typ", monthlyCalendarTyp);
    compiler.addSource("/modules/weekly_hobonichi.typ", weeklyHobonichiTyp);
    compiler.addSource("/modules/notes.typ", notesTyp);

    const renderer = createTypstRenderer();
    await renderer.init({
      getModule: () => rendererWasmUrl,
    });

    return { compiler, renderer };
  })();

  return initPromise;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  const started = performance.now();

  try {
    const { compiler, renderer } = await ensureReady(req.fontUrls);
    compiler.mapShadow("/plan.json", encoder.encode(req.planJson));

    if (req.kind === "svg") {
      const compiled = await compiler.compile({
        mainFilePath: "/main.typ",
        root: "/",
        format: FORMAT_VECTOR,
        diagnostics: "unix",
      });

      if (!compiled.result) {
        const diag = Array.isArray(compiled.diagnostics)
          ? compiled.diagnostics.join("\n")
          : String(compiled.diagnostics ?? "Typst compilation failed.");
        throw new Error(diag);
      }

      const svg = await renderer.renderSvg({
        format: "vector",
        artifactContent: compiled.result,
      });
      const res: WorkerResponse = {
        id: req.id,
        kind: "svg",
        svg,
        elapsedMs: Math.round(performance.now() - started),
      };
      self.postMessage(res);
    } else if (req.kind === "pdf") {
      const compiled = await compiler.compile({
        mainFilePath: "/main.typ",
        root: "/",
        format: FORMAT_PDF,
        diagnostics: "unix",
      });

      if (!compiled.result) {
        const diag = Array.isArray(compiled.diagnostics)
          ? compiled.diagnostics.join("\n")
          : String(compiled.diagnostics ?? "Typst PDF compilation failed.");
        throw new Error(diag);
      }

      const pdf = compiled.result as Uint8Array;
      const res: WorkerResponse = {
        id: req.id,
        kind: "pdf",
        pdf,
        elapsedMs: Math.round(performance.now() - started),
      };
      self.postMessage(res, [pdf.buffer]);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const res: WorkerResponse = { id: req.id, kind: "error", message };
    self.postMessage(res);
  }
};
