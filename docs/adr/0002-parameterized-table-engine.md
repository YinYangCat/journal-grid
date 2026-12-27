# ADR 0002: Parameterized Table Engine (v2)

- **Status:** Accepted
- **Date:** 2026-12-27
- **Branch:** `feat/v2-parameterized-engine`
- **Builds on:** [ADR 0001: Universal Tabular Engine](./0001-universal-tabular-engine.md)

## Context

ADR 0001 unified the Typst renderer around a single recursive `Cell ⇄ Table ⇄ TextItem` IR, eliminating specialized block renderers. However, v1 YAML blueprints still depended on hidden TypeScript magic in `src/planner.ts`:

- **Hardcoded calendar fillers:** `table.fill: months | month_matrix | weekdays | calendar_legend` and special row tokens (`days_of_month`, `days_of_week`) lived in TypeScript, not YAML.
- **Fixed page scopes:** `pages` only understood `repeat: monthly` and `repeat: weekly`, making arbitrary layouts (e.g., 366-day 5-year journals, multi-year overviews, or custom N-day logs) impossible without engine code changes.
- **Ambient template variables:** `{{day}}`, `{{month_name}}`, `{{year}}`, `{{events}}`, and `{{week_range}}` materialized implicitly from planner state, obscuring data flow for both humans and AI tools.
- **YAML anchor reuse:** Component composition relied on raw YAML anchors (`&mini_cal` / `*mini_cal`), which cannot accept typed parameters or compute local bindings.

## Decision

Adopt the **v2 Parameterized Table Engine** as a clean-cut architecture with **strictly zero hidden magic**. The Typst IR (`Cell ⇄ Table ⇄ TextItem` in `templates/table.typ`) stays unchanged; all calendar layout logic moves from hardcoded TypeScript fillers into explicit, composable YAML powered by five small primitives:

```
YAML Blueprint (vars, calendar, components, pages) + std/components.yaml
  ──▶ Expression Evaluator (src/expr.ts) + Pure UTC Calendar Fns (src/cal-fns.ts)
  ──▶ Parameterized Table & Component Expander (src/planner.ts)
  ──▶ Resolved Cell ⇄ Table ⇄ TextItem IR
  ──▶ Typst Renderer (templates/table.typ)
```

### Core Primitives

1. **Pure Expression Evaluator (`src/expr.ts`):**
   - Zero-dependency recursive-descent parser for `{{ ... }}` expressions (arithmetic, comparisons, boolean logic, dot/bracket indexing on arrays and KV maps, function calls, and lazy `if(cond, a, b)`).
   - Exact single-mustache strings (`"{{ expr }}"`) return typed values (number, boolean, array, null); strings with surrounding text interpolate to strings.
   - Strictly no ambient variables: every identifier resolves from `vars`, `calendar`, `theme`, `params`, `let`, or loop indices (`i` in `repeat`; `r`, `c` in `table`).
2. **Pure UTC Calendar & `.ics` Function Library (`src/cal-fns.ts`):**
   - Stateless UTC date math (`days_in_month`, `first_weekday_col`, `is_valid_date`, `weekday`, `weekday_col`, `is_weekend`, `iso_date`, `cal_day_month`, `cal_day_of_month`).
   - Range and week queries (`months_in_range`, `range_month_year`, `range_month_num`, `weeks_in_month`, `week_day_*`, `week_range_label`, `week_num`, `iso_week`, `week_start_iso`, `is_day_in_week`).
   - `.ics` calendar queries (`events_text`, `has_events`, `badge_colors`, `calendars_count`, `calendar_name`, `calendar_color`).
3. **Parameterized `Table`:**
   - `rows` accepts an integer expression or a list of row objects (where any row object may declare `repeat: "{{ expr }}"` + `let:` binding `i`, e.g., habit-tracker days or 5-year rows).
   - `columns` accepts an integer expression or a nested column map/list with `rows:` overrides.
   - `cell:` templates evaluate once per `(r, c)` with optional `let:` bindings.
4. **Data-Driven `pages` & First-Class `components`:**
   - `pages` entries support `repeat: "{{ expr }}"`, `let: { ... }`, `anchor: "{{ ... }}"`, and `items: [...]`, `use: <component>` + `with: { ... }`, or `{ name, anchor, page | left + right }`.
   - `components:` declare explicit `params: { name: required | defaultVal }`, optional `let: { ... }`, and a Cell/Table or Page/Spread body. Callers invoke them via `use:` + `with:` plus optional placement overrides (`width`, `height`, `x_align`, `y_align`, `margin`, `bg_color`).
5. **Explicit YAML Standard Library (`std/components.yaml`):**
   - `std.weekday_header`, `std.month_matrix`, `std.mini_cal`, `std.calendar_legend`, and `std.page_header` are authored in pure v2 YAML. Users can inspect, override, or fork any standard component without touching TypeScript.

## Consequences

- **Arbitrary Journal Architectures in Pure YAML:** Multi-year journals (`presets/hobonichi-5year.yaml` with 6×2 column-major yearly overviews and 366 daily spreads handling Feb 29 via `is_valid_date`) and split-spread weekly planners (`presets/weekly-slim.yaml`) are authored purely in YAML with no engine-side layout special cases.
- **Traceable Data Flow:** Every rendered value, color, badge, and GoodNotes hyperlink (`anchor` / `link_to`) traces explicitly back to `vars`, `calendar`, `theme`, `params`, `let`, or loop indices.
- **Unchanged Typst Renderer:** `templates/table.typ` remains untouched and shared identically between CLI `typst` and browser `typst.ts` WASM.
- **Clean-Cut Schema Break:** v1 `table.fill`, `repeat: monthly | weekly`, `days_of_month`/`days_of_week`, and ambient variables are removed rather than maintained alongside v2.
