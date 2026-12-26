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
npm run pilot
npm run full
npm run generate -- --config presets/pilot-1month.yaml --out out/pilot.pdf --png-dir out/previews
```

## Configurable Options (`presets/*.yaml`)

- **`calendar`**: any `year` or custom `start_date`..`end_date`, `week_start` (`monday` | `sunday`), customizable month/day labels and weekend days.
- **`paper`**: presets (`slim-tall` `94×188mm`, `b6-slim`, `a5`, `custom`), custom `width_mm`/`height_mm`, gutter-aware `margins_mm`, and `page_mode` (`single` | `spread`).
- **`grid`**: `square` | `dot` | `lined` | `blank` with configurable `spacing_mm` (default `3.55`).
- **`theme`**: 6-digit hex colors (`ink`, `muted`, `accent`, `saturday_accent`, `grid_line`, `rule_line`, `surface`, `weekend_tint`).
- **`goodnotes`**: toggle `hyperlinks` and PDF sidebar `bookmarks`.
- **`pages`**: universal recursive `Cell` / `Table` / `TextItem` / `ShapeItem` layout with reusable `components:`, flush `[0, 1]` alignments, `.ics` calendar badges, and `repeat: monthly` / `repeat: weekly`.
