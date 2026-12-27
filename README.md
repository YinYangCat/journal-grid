# JournalGrid

Configurable, **pure parameterized tabular** journal PDF generator for **printing** and **GoodNotes**, built with **TypeScript + Typst** in a **Nix Flake** environment. Includes a 100% client-side **live YAML workbench** (GitHub Pages ready).

## Architecture

Everything — weekly planners, habit trackers, split-spread calendars, and 5-year journals — is composed from **one layout primitive (`Cell ⇄ Table`)**, **one iteration primitive (`Table (r, c)` & `pages repeat (i)`)**, **pure UTC calendar functions**, and **explicit parameterized YAML components** (see [ADR 0001](docs/adr/0001-universal-tabular-engine.md) & [ADR 0002](docs/adr/0002-parameterized-table-engine.md)):

```
YAML / JSON config + std/components.yaml
  ──▶ Expression & Calendar Engine [src/expr.ts, src/cal-fns.ts]
  ──▶ Planner [src/planner.ts] (expands components, tables & repeats ──▶ plan.json + grid warnings)
  ──▶ Renderer [Typst CLI locally / typst.ts WASM in browser] (exact mm geometry, honest grid pitch)
  ──▶ Output PDF (GoodNotes bookmarks/links + A4/A3/Letter sewn or loose-leaf print imposition)
```

## Quick Start

```bash
# Enter dev shell (or allow direnv)
nix develop

# Launch live YAML workbench in your browser (http://localhost:5173)
npm run web:dev

# Run unit + integration + Typst PDF compilation tests
npm test

# Build static GitHub Pages bundle (outputs to dist-web/)
npm run web:build

# Generate PDFs via CLI
npm run full
npm run generate -- --config presets/hobonichi-5year.yaml --out out/hobonichi-5year.pdf
npm run generate -- --config presets/grid-fit-demo.yaml --out out/grid-fit-demo.pdf --png-dir out/previews

# Export A4 sewn signatures (4 sheets = 16 pages/sig, top-left aligned with crop & fold marks)
npm run generate -- --config presets/weekly-slim.yaml --print signatures --sheet a4 --out out/weekly-slim-a4.pdf
```

## Included Presets & Explicit Standard Library

- **[`std/components.yaml`](std/components.yaml)** — Inspectable, zero-magic standard components (`std.page_header`, `std.weekday_header`, `std.month_matrix`, `std.mini_cal`, `std.calendar_legend`) written in pure v2 YAML so both humans and AI can read or override them.
- **[`presets/weekly-slim.yaml`](presets/weekly-slim.yaml)** — Full-year slim-tall weekly journal with cover, yearly overview, monthly habit tracker, split-spread monthly calendar, weekly spreads with floating mini-calendar, `.ics` holiday badges, and GoodNotes hyperlinks.
- **[`presets/hobonichi-5year.yaml`](presets/hobonichi-5year.yaml)** — 2026–2030 A5 5-year journal with cover, 5 column-major yearly overviews, and 366 daily 5-year spreads (including leap-year Feb 29 handling).
- **[`presets/grid-fit-demo.yaml`](presets/grid-fit-demo.yaml)** — 1-page visual comparison of `pattern_fit: tile | snap | center` across `square`, `dot`, and `lined` grids.

## AI-Assisted Journal Design

Click **`AI_GUIDE.md` (Copy for AI)** in the workbench (or open [`docs/AI_GUIDE.md`](docs/AI_GUIDE.md)), paste it into ChatGPT, Claude, or Gemini, and describe the journal you want. Because all standard components live in explicit YAML and the planner emits deterministic `grid_remainder` warnings, AI assistants can inspect, customize, and validate any layout cleanly.

## Key Capabilities

- **Zero-magic expressions & UTC calendar functions:** Explicit `vars`, `params`, `let`, and loop indices (`i`, `r`, `c`) with pure calendar queries (`days_in_month`, `first_weekday_col`, `is_valid_date`, `cal_day_month`, `weeks_in_month`, `badge_colors`, `events_text`, etc.).
- **Honest grid patterns:** `square` | `dot` | `lined` | `blank` with global or per-cell `spacing_mm`, explicit `pattern_fit` (`tile` | `snap` | `center`), and automatic `grid_remainder` warnings when a `tile` cell doesn't divide evenly.
- **Paper & Theme:** Presets (`slim-tall` `94×188mm`, `b6-slim`, `a5`, `custom`), gutter-aware `margins_mm`, `single` | `spread` page modes, and 6-digit hex theme tokens.
- **Print Imposition (UI & CLI, outside YAML):** Export **Digital (GoodNotes)**, **A4/A3/Letter Sewn Signatures**, or **Loose-Leaf** with top-left alignment (2 straight cuts), duplex X-mirroring, and crop/fold marks.

## Contributing & Deployment

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for feature branching, `main` branch protection ruleset setup (`.github/rulesets/main-protection.json`), issue labels, and GitHub Pages CI/CD (`.github/workflows/ci-deploy.yml`).
