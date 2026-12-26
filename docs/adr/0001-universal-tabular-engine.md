# ADR 0001: Universal Tabular Engine

- **Status:** Accepted
- **Date:** 2026-12-26
- **Branch:** `refactor/universal-table-engine`

## Context

The initial Block-Grid engine (`main`) used ~9 specialized block types (`cover`, `header`, `yearly_overview`, `month_grid`, `table`, `week_days`, `mini_calendar`, `checklist`, `grid`) plus `row`/`col` containers, backed by a 758-line Typst renderer with separate layout code paths per block.

As real-world journal customization grew (nested habit columns, explicit dividers, cell background colors, `.ics` badges, custom headers, and floating mini-calendars over grid paper), maintaining separate block types created friction:
- Features added to `table` (explicit `border`, `bg_color`, text styling) did not automatically work in headers, checklists, weekly rows, or monthly calendars.
- Page headers and paper margins lived outside the layout system instead of following the same rules.
- Coarse discrete alignment (`left`/`center`/`right`) and implicit padding limited fine-grained typographic control.

## Decision

Adopt the **Universal Tabular Principle**: every journal page and component is built from **one recursive primitive** (`Cell` ⇄ `Table` ⇄ `TextItem`).

```
Page (= Root Cell of paper width × height)
  └── Cell
        ├── box style:  bg_color, pattern (square | dot | lined), border
        └── children[]  (layered in order, positioned inside the cell)
              ├── TextItem  { text, x_align, y_align, margin, text_color, text_style, font_size, rotate, badge_colors, pill_bg, link_to }
              └── Table     { rows, columns, width, height, x_align, y_align, margin, cells[][] }
```

### Core Rules
1. **Page = Root Cell:** A page is simply a `Cell` sized to `(paper.width_mm, paper.height_mm)`. Page margins are just the `margin` of the root content inside that page cell.
2. **One Spacing Property (`margin`, child-owned):** There is no separate `padding` vs. `cell_padding`. Every child (`Table` or `TextItem`) declares its own outer `margin` inside its parent cell (default `0`).
3. **Flush Continuous `[0, 1]` Alignment (`x_align`, `y_align`):**
   - Replaces discrete `left/center/right` and `top/middle/bottom` everywhere.
   - `0` places the start edge flush against the child's margin box; `0.5` centers; `1` places the end edge flush against the opposite margin edge.
   - Computed from measured content size: `offset = align * (inner_size - content_size)`.
4. **Top-Down Inheritance & Ergogen-Style Cell Overrides:**
   - Styles cascade strictly downward: `Table ──▶ Column ──▶ Row ──▶ Cell ──▶ TextItem`.
   - Any property can be overridden at the finest grain (e.g., `columns.Sleep.rows["1"]` or per-`TextItem` inside `texts: [...]`).
   - `text: "..."` is shorthand for a single `TextItem` inheriting all cell text styles; `texts: [...]` allows multiple independently positioned/styled text objects inside one cell.
5. **Patterned Cells + Overlays:**
   - A `Cell` may carry a vector `pattern` (`square`, `dot`, `lined` at `spacing_mm`) and still host positioned `children` on top (e.g., a full-page square grid with a sized `mini_calendar` table at `x_align: 1, y_align: 0`).
6. **Calendar Logic as Pure Data Generators:**
   - `days_of_month`, `days_of_week`, `month_calendar`, `mini_calendar`, and `yearly_overview` do not have dedicated Typst renderers.
   - They run in TypeScript (`src/planner.ts`) and emit standard `Table` / `Cell` / `TextItem` trees (with `.ics` circular pie badges, pastel event pills, and GoodNotes anchor links).
7. **Explicit Styling, No Hidden Magic:**
   - No automatic thick dividers or automatic label rotation thresholds; borders, rotation (`label: horizontal | vertical` or `rotate`), colors, and margins are explicit in YAML.
   - Reserved day font colors (`ink`, `saturday_accent`, `accent`) remain strictly reserved for weekday/Sat/Sun text; `.ics` calendar `bg_color` is only used for circular badges and pastel event pills.

## Consequences

- **Simpler Renderer:** `templates/table.typ` replaces `templates/blocks.typ` with a single recursive `render-cell` ⇄ `render-table` engine (~200 lines), shared identically by CLI `typst` and browser `typst.ts` WASM.
- **Uniform Capabilities:** Borders, `bg_color`, `pattern`, `margin`, `x_align`/`y_align`, multi-text, and single-cell overrides work identically on headers, trackers, checklists, weekly rows, monthly calendars, and cover pages.
- **Schema Break (Clean Cut):** This replaces the 9-block YAML schema on `refactor/universal-table-engine` (`main` retains the legacy Block-Grid engine for reference). Presets, tests, and the web workbench are migrated to the new schema.
