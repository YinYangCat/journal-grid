import { yaml } from "@codemirror/lang-yaml";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { parse as parseYaml } from "yaml";
import { buildJournalPlan, daysInMonth, type JournalPlan } from "../src/planner.js";
import { type DeepPartial, type JournalConfig, resolveConfig } from "../src/schema.js";
import type { WorkerRequest, WorkerResponse } from "./worker.js";

import fullPresetYaml from "../presets/hobonichi-weeks.yaml?raw";
import pilotPresetYaml from "../presets/pilot-1month.yaml?raw";

const STORAGE_KEY = "journalgen:yaml:v1";
const PRESETS: Record<string, string> = {
  pilot: pilotPresetYaml,
  full: fullPresetYaml,
};

const fontUrls = [
  new URL("fonts/InterVariable.ttf", window.location.href).href,
  new URL("fonts/InterVariable-Italic.ttf", window.location.href).href,
];

const presetSelect = document.getElementById("preset-select") as HTMLSelectElement;
const resetBtn = document.getElementById("reset-btn") as HTMLButtonElement;
const scopeSelect = document.getElementById("scope-select") as HTMLSelectElement;
const autoToggle = document.getElementById("auto-toggle") as HTMLInputElement;
const statusPill = document.getElementById("status-pill") as HTMLSpanElement;
const generateBtn = document.getElementById("generate-btn") as HTMLButtonElement;
const downloadYamlIcon = document.getElementById("download-yaml-icon") as HTMLButtonElement;
const zoomOutBtn = document.getElementById("zoom-out") as HTMLButtonElement;
const zoomInBtn = document.getElementById("zoom-in") as HTMLButtonElement;
const zoomResetBtn = document.getElementById("zoom-reset") as HTMLButtonElement;
const zoomLabel = document.getElementById("zoom-label") as HTMLSpanElement;
const pageMeta = document.getElementById("page-meta") as HTMLSpanElement;
const svgContainer = document.getElementById("svg-container") as HTMLDivElement;
const errorBar = document.getElementById("error-bar") as HTMLDivElement;
const dlPdfBtn = document.getElementById("dl-pdf") as HTMLButtonElement;
const dlPdfStatus = document.getElementById("dl-pdf-status") as HTMLSpanElement;
const dlYamlBtn = document.getElementById("dl-yaml") as HTMLButtonElement;
const dlPlanBtn = document.getElementById("dl-plan") as HTMLButtonElement;
const spreadCount = document.getElementById("spread-count") as HTMLSpanElement;
const spreadList = document.getElementById("spread-list") as HTMLUListElement;

const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

let nextReqId = 1;
let latestPreviewReqId = 0;
let pendingPdfReqId: number | null = null;
let lastFullPlan: JournalPlan | null = null;
let zoom = 1;
let debounceTimer: number | null = null;

function setStatus(text: string, state: "idle" | "ok" | "err" = "idle"): void {
  statusPill.textContent = text;
  statusPill.classList.remove("ok", "err");
  if (state !== "idle") statusPill.classList.add(state);
}

function showError(msg: string | null): void {
  if (!msg) {
    errorBar.classList.add("hidden");
    errorBar.textContent = "";
    return;
  }
  errorBar.classList.remove("hidden");
  errorBar.textContent = msg;
}

function applyZoom(): void {
  zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  svgContainer.style.transform = `scale(${zoom})`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildSampleConfig(fullCfg: JournalConfig): JournalConfig {
  const start = fullCfg.calendar.start_date!;
  const [y, m] = start.split("-").map(Number) as [number, number];
  const lastDay = daysInMonth(y, m);
  const sampleEnd = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const clampedEnd = sampleEnd < fullCfg.calendar.end_date! ? sampleEnd : fullCfg.calendar.end_date!;
  return {
    ...fullCfg,
    calendar: {
      ...fullCfg.calendar,
      end_date: clampedEnd,
    },
    sections: fullCfg.sections.map((s) =>
      s.type === "notes" ? { ...s, count: Math.min(s.count, 2) } : s,
    ),
  };
}

function renderStructureList(plan: JournalPlan): void {
  spreadCount.textContent = String(plan.spreads.length);
  spreadList.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const s of plan.spreads) {
    const li = document.createElement("li");
    li.className = "spread-item";
    const label = document.createElement("span");
    label.textContent = s.bookmark || s.anchor;
    const kind = document.createElement("span");
    kind.className = "spread-kind";
    kind.textContent = s.kind.replace("_", " ");
    li.append(label, kind);
    frag.appendChild(li);
  }
  spreadList.appendChild(frag);
}

function parseEditorConfig(source: string): JournalConfig {
  const parsed = parseYaml(source) as DeepPartial<JournalConfig>;
  return resolveConfig(parsed);
}

function triggerPreview(): void {
  const source = editor.state.doc.toString();
  localStorage.setItem(STORAGE_KEY, source);

  let fullCfg: JournalConfig;
  try {
    fullCfg = parseEditorConfig(source);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    showError(msg);
    setStatus("Config error", "err");
    return;
  }

  const fullPlan = buildJournalPlan(fullCfg);
  lastFullPlan = fullPlan;
  renderStructureList(fullPlan);

  const isSample = scopeSelect.value === "sample";
  const previewPlan = isSample ? buildJournalPlan(buildSampleConfig(fullCfg)) : fullPlan;

  const id = nextReqId++;
  latestPreviewReqId = id;
  showError(null);
  setStatus("Compiling…");

  const req: WorkerRequest = {
    id,
    kind: "svg",
    planJson: JSON.stringify(previewPlan),
    fontUrls,
  };
  worker.postMessage(req);
}

function triggerPdfDownload(): void {
  const source = editor.state.doc.toString();
  let fullCfg: JournalConfig;
  try {
    fullCfg = parseEditorConfig(source);
  } catch (err) {
    showError(err instanceof Error ? err.message : String(err));
    setStatus("Config error", "err");
    return;
  }

  const fullPlan = buildJournalPlan(fullCfg);
  lastFullPlan = fullPlan;
  const id = nextReqId++;
  pendingPdfReqId = id;
  dlPdfStatus.textContent = "Building…";
  dlPdfBtn.disabled = true;

  const req: WorkerRequest = {
    id,
    kind: "pdf",
    planJson: JSON.stringify(fullPlan),
    fontUrls,
  };
  worker.postMessage(req);
}

worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
  const res = event.data;

  if (res.kind === "error") {
    showError(res.message);
    setStatus("Typst error", "err");
    if (res.id === pendingPdfReqId) {
      pendingPdfReqId = null;
      dlPdfStatus.textContent = "Full PDF ↓";
      dlPdfBtn.disabled = false;
    }
    return;
  }

  if (res.kind === "svg") {
    if (res.id !== latestPreviewReqId) return; // stale preview
    svgContainer.innerHTML = res.svg;
    showError(null);
    const scopeTag = scopeSelect.value === "sample" ? "sample" : "full";
    const fullSpreads = lastFullPlan?.spreads.length ?? 0;
    const p = lastFullPlan?.paper;
    pageMeta.textContent = p
      ? `${p.width_mm}×${p.height_mm}mm · ${p.page_mode} · ${fullSpreads} spreads total`
      : "";
    setStatus(`Ready (${scopeTag}) · ${res.elapsedMs}ms`, "ok");
  } else if (res.kind === "pdf") {
    if (res.id !== pendingPdfReqId) return;
    pendingPdfReqId = null;
    dlPdfStatus.textContent = `Full PDF ↓ (${res.elapsedMs}ms)`;
    dlPdfBtn.disabled = false;
    const year = lastFullPlan?.meta.year ?? "journal";
    downloadBlob(
      new Blob([res.pdf as BlobPart], { type: "application/pdf" }),
      `journal-${year}.pdf`,
    );
  }
};

const initialYaml = localStorage.getItem(STORAGE_KEY) ?? pilotPresetYaml;

const editor = new EditorView({
  doc: initialYaml,
  parent: document.getElementById("editor-host")!,
  extensions: [
    basicSetup,
    yaml(),
    oneDark,
    keymap.of([
      {
        key: "Mod-Enter",
        run: () => {
          triggerPreview();
          return true;
        },
      },
    ]),
    EditorView.updateListener.of((update) => {
      if (!update.docChanged || !autoToggle.checked) return;
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => triggerPreview(), 350);
    }),
  ],
});

function loadPreset(key: string): void {
  const doc = PRESETS[key] ?? pilotPresetYaml;
  editor.dispatch({
    changes: { from: 0, to: editor.state.doc.length, insert: doc },
  });
  triggerPreview();
}

presetSelect.addEventListener("change", () => loadPreset(presetSelect.value));
resetBtn.addEventListener("click", () => loadPreset(presetSelect.value));
scopeSelect.addEventListener("change", () => triggerPreview());
generateBtn.addEventListener("click", () => triggerPreview());

zoomInBtn.addEventListener("click", () => {
  zoom = Math.min(2.5, Number((zoom + 0.15).toFixed(2)));
  applyZoom();
});
zoomOutBtn.addEventListener("click", () => {
  zoom = Math.max(0.4, Number((zoom - 0.15).toFixed(2)));
  applyZoom();
});
zoomResetBtn.addEventListener("click", () => {
  zoom = 1;
  applyZoom();
});

dlPdfBtn.addEventListener("click", () => triggerPdfDownload());

const downloadYaml = () => {
  const blob = new Blob([editor.state.doc.toString()], { type: "text/yaml;charset=utf-8" });
  downloadBlob(blob, "journal-config.yaml");
};
dlYamlBtn.addEventListener("click", downloadYaml);
downloadYamlIcon.addEventListener("click", downloadYaml);

dlPlanBtn.addEventListener("click", () => {
  if (!lastFullPlan) return;
  const blob = new Blob([JSON.stringify(lastFullPlan, null, 2)], { type: "application/json" });
  downloadBlob(blob, "journal-plan.json");
});

applyZoom();
triggerPreview();
