# journal_template

Configurable, Hobonichi Weeks–style journal PDF generator for **printing** and **GoodNotes**, built with **TypeScript + Typst** in a **Nix Flake** environment.

## Architecture

```
config.json (year/range, paper, margins, grid, theme, ordered modules)
  ──▶ Planner [TypeScript, zero runtime deps] (validates config, computes calendar & anchors ──▶ plan.json)
  ──▶ Renderer [Typst templates] (draws modular pages with exact mm geometry)
  ──▶ Output PDF (print-ready + GoodNotes bookmarks & internal hyperlinks)
```

The pure-TypeScript planner (`src/schema.ts`, `src/planner.ts`) and `.typ` templates (`templates/`) are decoupled from the CLI so the same engine can later run client-side on GitHub Pages via `@myriaddreamin/typst.ts` or behind a local MCP server.

## Quick Start

```bash
# Enter dev shell (or allow direnv)
nix develop

# Run unit tests
npm test

# Generate 1-month pilot PDF + PNG previews
npm run generate -- --config presets/pilot-1month.json --out out/pilot-1month.pdf --png-dir out/previews

# Generate full-year 2027 Hobonichi Weeks PDF
npm run full
```

## Configurable Options (`presets/*.json`)

- **`calendar`**: any `year` or custom `start_date`..`end_date`, `week_start` (`"monday"` | `"sunday"`), customizable month/day labels and weekend days.
- **`paper`**: presets (`"hobonichi-weeks"` `94×188mm`, `"b6-slim"`, `"a5"`, `"custom"`), custom `width_mm`/`height_mm`, gutter-aware `margins_mm`, and `page_mode` (`"single"` | `"spread"`).
- **`grid`**: `"square"` | `"dot"` | `"lined"` | `"blank"` with configurable `pitch_mm` (default `3.55`).
- **`goodnotes`**: toggle `hyperlinks` and PDF sidebar `bookmarks`.
- **`sections`**: composable ordered list of `cover`, `yearly_overview`, `monthly_loop` (`monthly_tracker`, `monthly_calendar`, `weekly_hobonichi`), and `notes`.
