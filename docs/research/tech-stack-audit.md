# Tech Stack Audit: Configurable Journal PDF Generator

> **Scope:** Primary-source verification of the proposed **TypeScript + Typst + Nix Flake** stack for a configurable Hobonichi Weeks–style journal generator targeting: (1) fast local CLI, (2) print-exact & GoodNotes-ready PDFs, (3) free static hosting on GitHub Pages, and (4) a future MCP server.

---

## Executive Verdict: **Go with caveats**

The **TypeScript (pure config validator + calendar/page planner -> `plan.json`) + Typst (`.typ` templates -> PDF)** architecture is a **strong Go** for goals 1–3 and local `stdio` MCP, with **three specific caveats** that should shape Iteration 1:

1. **GitHub Pages + `typst.ts` works natively (no COOP/COEP required), but watch payload size:** `@myriaddreamin/typst-ts-web-compiler` runs single-threaded `wasm-bindgen` WASM (~7.62 MB network footprint) and does **not** require `SharedArrayBuffer` or custom HTTP headers (the project's own live demos run on GitHub Pages). To keep downloads fast and ensure pixel-identical output across CLI and browser, **bundle 1–2 lightweight open-source `.ttf`/`.otf` fonts in the repo** instead of loading Typst's ~4.4 MB+ default font assets.
2. **Pass `plan.json` via file/VFS (`json("/plan.json")`), not `sys.inputs`:** `sys.inputs` values are CLI strings subject to shell escaping and OS `ARG_MAX` limits for full-year plans. Reading `json("/plan.json")` works identically in `typst compile` (disk) and `typst.ts` (`$typst.mapShadow("/plan.json", bytes)`).
3. **Free-tier remote MCP (Cloudflare Workers) cannot run Typst WASM compilation:** Cloudflare Workers Free enforces a **10 ms CPU time limit per request**. Local `stdio` MCP can run the full TS + native `typst` pipeline; a free Cloudflare Workers MCP server should run only the pure-TS validator/planner and return a deep-link URL to the GitHub Pages app for client-side PDF compilation.

```text
Shared Core (Pure TS):   config.json ──▶ Validator + Calendar Planner ──▶ plan.json
                                                                             │
  ├─ Local CLI / stdio MCP:  plan.json + templates/*.typ ──▶ typst CLI ──────┼──▶ journal.pdf
  ├─ GitHub Pages (Browser): plan.json + templates/*.typ ──▶ typst.ts WASM ──┘
  └─ Remote MCP (CF Free):   config.json ──▶ Validator/Planner ──▶ plan.json / GitHub Pages URL
```

---

## 1. Typst Core Capabilities

| Capability | Status | Primary-Source Verification |
| :--- | :--- | :--- |
| **JSON data loading** | Native | `json(str \| path \| bytes) -> any` converts JSON objects, arrays, numbers, booleans, and `null` directly into native Typst dictionaries, arrays, `int`/`float`, `bool`, and `none`. ([Typst Reference: JSON](https://typst.app/docs/reference/data-loading/json/)) |
| **CLI inputs (`sys.inputs`)** | Native (strings only) | `--input key=value` populates `sys.inputs.key` as `str`; structured data requires `json(bytes(sys.inputs.key))`. ([Typst Reference: System](https://typst.app/docs/reference/foundations/sys/)) |
| **Exact mm geometry & grids** | Native | `#set page(width: 94mm, height: 188mm, margin: (top: ..., bottom: ..., left: ..., right: ...))` supports exact `mm`, `cm`, `in`, `pt` lengths; `#grid(columns: ..., rows: ..., gutter: ...)` supports fixed `mm`, `%`, `auto`, and `fr` tracks. ([Typst Reference: Page](https://typst.app/docs/reference/layout/page/), [Typst Reference: Grid](https://typst.app/docs/reference/layout/grid/)) |
| **Internal PDF hyperlinks** | Native | `#link(<label>)[...]` creates clickable internal PDF GoTo link annotations targeting any labeled element (`<week-2026-w01>`), including grid cells, calendar dates, or side navigation tabs. ([Typst Reference: Link](https://typst.app/docs/reference/model/link/)) |
| **PDF bookmarks / outline (GoodNotes)** | Native via `heading` | Typst automatically emits the PDF outline tree (bookmarks sidebar in GoodNotes/Preview/Acrobat) from `heading` elements, controlled via `bookmarked: true/false` and `outlined: true/false`. ([Typst Reference: Heading](https://typst.app/docs/reference/model/heading/)) |

### Caveat: Hidden/Custom PDF Bookmarks
Typst does not yet expose a standalone manual bookmark primitive (tracked in [typst/typst#1226](https://github.com/typst/typst/issues/1226)). For journal spreads where you want GoodNotes outline entries (e.g., `2026` -> `January` -> `Week 01`) without altering visual layout, emit `heading(level: ..., outlined: false, bookmarked: true)[...]` and suppress or customize its visual rendering via a `#show heading` rule (e.g., zero-height/placed anchor).

---

## 2. `@myriaddreamin/typst.ts` on GitHub Pages (Critical Check)

### Does `typst.ts` require `SharedArrayBuffer` or COOP/COEP headers?
**No.**
- GitHub Pages serves static files only and **does not support custom HTTP response headers** (`Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy`). ([GitHub Docs: About GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages))
- `@myriaddreamin/typst-ts-web-compiler` compiles via single-threaded `wasm-bindgen` WebAssembly with an async Promise API and **does not require `SharedArrayBuffer`, WASM atomics, or COOP/COEP headers**. The repository itself hosts live client-side preview/compiler demos directly on GitHub Pages (`github-pages/preview.html`). ([Myriad-Dreamin/typst.ts](https://github.com/Myriad-Dreamin/typst.ts), [typst.ts Docs](https://myriad-dreamin.github.io/typst.ts/))
- **Web Worker note:** Running compilation inside a standard Web Worker (which does *not* require COOP/COEP) is still recommended to keep the browser UI responsive during 100+ page PDF compilation (and is required if `FetchPackageRegistry` synchronous XHR is ever used).

### WASM Size, Multi-File Virtual FS, and Font Loading
- **WASM footprint:** `@myriaddreamin/typst-ts-web-compiler` (`typst_ts_web_compiler_bg.wasm`) is **~7.62 MB** over the network. The optional SVG renderer (`typst-ts-renderer`) is **~350 KB**. ([typst.ts Docs](https://myriad-dreamin.github.io/typst.ts/))
- **Default font footprint:** Preloading Typst's standard font sets via `preloadFontAssets` adds **~4.42 MB** (text/math/raw), **~1.42 MB** (CJK), or **~14.74 MB** (emoji). Instead, use `loadFonts([...])` inside `$typst.setCompilerInitOptions({ beforeBuild: [...] })` (or `$typst.mapShadow(...)`) to load only your repo's bundled `.ttf`/`.otf` weights (~100–300 KB each). ([Myriad-Dreamin/typst.ts](https://github.com/Myriad-Dreamin/typst.ts))
- **Multi-file modular templates & JSON:** Fully supported in memory:
  - `$typst.addSource("/templates/main.typ", src)` and `$typst.addSource("/templates/modules/weekly.typ", src)` register modular `.typ` files in the virtual FS.
  - `$typst.mapShadow("/plan.json", new TextEncoder().encode(jsonStr))` maps generated JSON data into the virtual FS.
  - `$typst.compile({ mainFilePath: "/templates/main.typ", format: "pdf" })` (or `$typst.pdf(...)`) returns a `Uint8Array` ready for `new Blob([pdfData], { type: "application/pdf" })`. ([typst.ts Docs](https://myriad-dreamin.github.io/typst.ts/))

---

## 3. Fallback Pure-TS PDF Libraries (Comparison)

| Library | Bundle Size | Internal GoTo Links | PDF Outlines / Bookmarks | Ergonomics for Journal Grids |
| :--- | :--- | :--- | :--- | :--- |
| **`@myriaddreamin/typst.ts`** | ~7.62 MB WASM + custom fonts | Native (`#link(<label>)`) | Native (`heading` outline tree) | **Best:** declarative `mm` page/grid layout, reusable `.typ` modules, typography & pagination handled by engine. |
| **`pdf-lib`** | ~419 kB min / ~173 kB min+gzip ([Bundlephobia](https://bundlephobia.com/package/pdf-lib)) | **Low-level only** — manually construct `Annot`/`Link`/`Dest` dicts via `pdfDoc.context.obj` ([Hopding/pdf-lib#206](https://github.com/Hopding/pdf-lib/issues/206), [#858](https://github.com/Hopding/pdf-lib/issues/858)) | **Low-level only** — no high-level API; manually wire `Outlines` catalog dicts ([Hopding/pdf-lib#786](https://github.com/Hopding/pdf-lib/issues/786), [#1151](https://github.com/Hopding/pdf-lib/issues/1151)) | **Poor:** imperative coordinate drawing; high boilerplate for complex modular spreads and text layout. |
| **`PDFKit`** | Larger (Node-oriented; needs browser polyfills) | Native annotations ([PDFKit Docs](https://pdfkit.org/docs/annotations.html)) | Native (`doc.outline.addItem(...)`) ([PDFKit Outlines](https://pdfkit.org/docs/outline.html)) | **Moderate:** imperative coordinate drawing; less clean than Typst for declarative templates. |
| **`jsPDF`** | Medium (browser-first) | Native (`doc.link`, `doc.textWithLink`) ([jsPDF Docs](https://raw.githack.com/parallax/jsPDF/master/docs/index.html)) | Via `outline` module | **Moderate:** imperative coordinates; weaker typography/grid system than Typst. |

**Takeaway:** Keep Typst as the primary engine. Only consider `pdf-lib` if a strict <500 KB total browser payload ever becomes mandatory (at the cost of writing custom layout + raw PDF outline/annotation builders).

---

## 4. MCP Server & Hosting Constraints

- **Standard MCP Transports:** The MCP specification defines two standard JSON-RPC (UTF-8) transports:
  1. **`stdio`**: Client spawns the server as a local subprocess (`stdin`/`stdout` newline-delimited JSON-RPC, logs on `stderr`).
  2. **Streamable HTTP** (replaces legacy HTTP+SSE): Independent remote server exposing a single HTTP endpoint accepting `POST` and `GET` with optional request-scoped SSE responses. ([MCP Specification: Transports](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports))
- **Why GitHub Pages cannot host an MCP server:** GitHub Pages is strictly static file hosting with no server-side execution layer; it cannot accept `POST` JSON-RPC requests or maintain SSE streams. ([GitHub Docs: About GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages))
- **Cloudflare Workers Free Tier for Remote MCP:**
  - Officially supported via the Cloudflare Agents SDK (`createMcpHandler` / `McpAgent`). ([Cloudflare Docs: Build a Remote MCP Server](https://developers.cloudflare.com/agents/guides/remote-mcp-server/))
  - **Limits (Free Plan):** 100,000 requests/day, **64 MiB** uncompressed Worker size limit (the older 3 MiB/10 MiB compressed limits were removed), **128 MB** isolate memory, and **10 ms CPU time per request**. ([Cloudflare Docs: Workers Platform Limits](https://developers.cloudflare.com/workers/platform/limits/))
  - **Architectural impact:** Compiling a full-year journal in Typst WASM will exceed the **10 ms CPU limit** on Workers Free. Therefore:
    - **Local `stdio` MCP:** Runs full TS planner + native `typst` CLI -> writes PDF to local disk.
    - **Free remote MCP (Cloudflare Workers):** Runs pure-TS config validation + calendar planning (<1 ms CPU) -> returns validated config, `plan.json` summary, and a pre-filled URL to the GitHub Pages app that compiles/downloads the PDF client-side.

---

## 5. Nix Flake Tooling

- **Verified Nixpkgs attribute names:**
  - `typst` — Typst CLI compiler.
  - `nodejs_22` (or `nodejs`) — Node.js runtime for TypeScript tooling.
  - **`poppler-utils`** (hyphenated) — provides `pdfinfo` / `pdftoppm` for automated PDF inspection and visual regression checks. **Do not use `poppler_utils`**: it is deprecated and evaluates to a `throw` in `pkgs/top-level/aliases.nix`. ([NixOS/nixpkgs: aliases.nix](https://github.com/NixOS/nixpkgs/blob/master/pkgs/top-level/aliases.nix))
- **Typst Font Discovery Caveat in Nix `devShell`:**
  - Sandboxed Nix builds and `nix develop` shells often isolate system font paths.
  - Set `TYPST_FONT_PATHS` (pointing to bundled repo fonts and/or nixpkgs font packages) or configure `FONTCONFIG_FILE` via `pkgs.makeFontsConf` in `shellHook`, and pass `--ignore-system-fonts` to `typst compile` so CLI builds never silently depend on host OS fonts. ([NixOS Wiki: Fonts](https://wiki.nixos.org/wiki/Fonts))

---

## Concrete Pre-Iteration 1 Adjustments

Before writing code in Iteration 1, lock in these four conventions so the local CLI, GitHub Pages app, and future MCP server share one clean seam:

1. **Unified JSON & template contract:** Always read `plan.json` from the Typst project root via `#let plan = json("/plan.json")` (never `sys.inputs` for large payloads). In CLI, compile with `typst compile --root <workdir> <workdir>/templates/main.typ <out.pdf>`; in `typst.ts`, mount the exact same paths via `addSource` and `mapShadow`.
2. **Repo-bundled fonts for CLI/browser parity:** Vendor 1–2 lightweight open-source font families (e.g., Inter or IBM Plex Sans, Regular + Medium/Bold `.ttf`/`.otf`) under `assets/fonts/`. Use `--font-path assets/fonts --ignore-system-fonts` in CLI/Nix and `loadFonts([...])` in `typst.ts`.
3. **GoodNotes bookmark helper in Typst:** Create a small `#let pdf-bookmark(level: 1, title) = ...` helper wrapping `heading(level: level, outlined: false, bookmarked: true)[#title]` with a zero-layout show rule, and verify both internal `#link(<label>)` jumps and sidebar bookmarks early using `pdfinfo` / `poppler-utils` and a real GoodNotes import test.
4. **Nix Flake packages:** Pin `typst`, `nodejs_22`, and `poppler-utils` (hyphenated), and export `TYPST_FONT_PATHS="$PWD/assets/fonts"` in `devShells.default.shellHook`.

---

## Final Verdict

**Go with caveats.** TypeScript + Typst + Nix Flake is the right stack for a print-exact, GoodNotes-hyperlinked, statically hosted Hobonichi Weeks–style journal generator. Adopting the four pre-Iteration 1 adjustments above eliminates the only real risks (font parity/payload bloat, CLI vs. WASM input divergence, Nix `poppler-utils`/font quirks, and Cloudflare Workers' 10 ms CPU cap for remote MCP).
