# journal_template

Configurable, universal tabular journal PDF generator for **printing** and **GoodNotes**, built with **TypeScript + Typst** in a **Nix Flake** environment. Includes an **Ergogen-style static YAML workbench** that runs 100% client-side in the browser (GitHub Pages ready).

## Architecture

```
YAML / JSON config (year/range, paper, margins, grid, theme, ordered modules)
  ──▶ Planner [TypeScript] (validates config, resolves safe anchors, computes calendar ──▶ plan.json)
  ──▶ Renderer [Typst CLI locally / typst.ts WASM in browser] (draws modular pages with exact mm geometry)
  ──▶ Output PDF (print-ready + GoodNotes bookmarks & internal hyperlinks)
```

## Quick Start

```bash
# Enter dev shell (or allow direnv)
nix develop

# Launch Ergogen-style live YAML workbench in your browser
npm run web:dev

# Build static GitHub Pages bundle (outputs to dist-web/)
npm run web:build

# Run unit + Typst compilation tests
npm test

# Generate PDFs via CLI (supports both .yaml and .json configs)
npm run full
npm run generate -- --config presets/weekly-slim.yaml --out out/weekly-slim.pdf --png-dir out/previews
# Export A4 sewn signatures (4 sheets = 16 pages/sig, top-left aligned with crop & fold marks)
npm run generate -- --config presets/weekly-slim.yaml --print signatures --sheet a4 --out out/weekly-slim-a4.pdf
```

## AI-Assisted Journal Design

Instead of hand-writing YAML from scratch, click **`AI_GUIDE.md` (Copy for AI)** in the workbench (or open [`docs/AI_GUIDE.md`](docs/AI_GUIDE.md)), paste it into ChatGPT, Claude, or Gemini, and describe the journal you want.

## Configurable Options (`presets/*.yaml`)

- **`calendar`**: any `year` or custom `start_date`..`end_date`, `week_start` (`monday` | `sunday`), portable `.ics` links, customizable month/day labels and weekend days.
- **`paper`**: presets (`slim-tall` `94×188mm`, `b6-slim`, `a5`, `custom`), custom `width_mm`/`height_mm`, gutter-aware `margins_mm`, and `page_mode` (`single` | `spread`).
- **`grid`**: `square` | `dot` | `lined` | `blank` with configurable `spacing_mm` (default `3.55`).
- **`theme`**: 6-digit hex colors (`ink`, `muted`, `accent`, `saturday_accent`, `grid_line`, `rule_line`, `surface`, `weekend_tint`).
- **`goodnotes`**: toggle `hyperlinks` and PDF sidebar `bookmarks`.
- **`components`**: reusable YAML anchors (`&name` / `*name` / `<<: *name`) for mini-calendars, headers, notes, or any repeated block.
- **`pages`**: universal recursive `Cell` / `Table` / `TextItem` / `ShapeItem` layout with flush `[0, 1]` alignments, `.ics` circular badges, and `repeat: monthly` / `repeat: weekly`.
- **Print Imposition (UI & CLI, outside YAML)**: export **Digital (GoodNotes)**, **A4/A3/Letter Sewn Signatures**, or **Loose-Leaf** with top-left alignment (2 straight cuts), duplex X-mirroring, and crop/fold marks.

## Contributing & Deployment

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for feature branching, `main` branch protection ruleset setup (`.github/rulesets/main-protection.json`), issue labels, and GitHub Pages CI/CD (`.github/workflows/ci-deploy.yml`).
