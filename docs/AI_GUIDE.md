# JournalGrid — Universal Tabular YAML Specification (AI Assistant Guide)

> **How to use this file:** Copy and paste this entire document into your AI assistant (Claude, ChatGPT, Gemini, etc.), then describe the journal you want (paper size, date range, habits, weekly layout, colors, calendars). Paste the generated YAML into the **JournalGrid** web workbench to preview and export to **GoodNotes PDF** or **A4 Sewn / Loose-Leaf Print PDF**.

---

## 1. Core Principle: Universal Tabular Engine

Every page and every component is built from **4 primitives** — there are no hardcoded page layouts:

```
Page (= Root Cell of paper width × height)
  └── Cell       { bg_color, pattern, spacing_mm, border, margin, children[] }
        ├── TextItem   { text, x_align, y_align, margin, font_size, font_weight, font_style, text_color, rotate, bg_color, dot_color, badge, link_to }
        ├── ShapeItem  { kind: square | circle, size, width, height, fill, stroke, stroke_width, radius, x_align, y_align, margin }
        └── Table      { rows, columns, width, height, x_align, y_align, margin, bg_color, border, fill, slice, ... }
```

### Universal Rules
1. **Flush `[0, 1]` Alignment (`x_align`, `y_align`):**
   - `x_align`: `0` = flush left, `0.5` = centered, `1` = flush right (any float `0.0`–`1.0`).
   - `y_align`: `0` = flush top, `0.5` = vertically centered, `1` = flush bottom (any float `0.0`–`1.0`).
2. **Single Spacing Property (`margin`, child-owned):**
   - Accepts a number in `mm` (`2`), a unit string (`"2mm"`, `"1.5pt"`), or `{ top, right, bottom, left, x, y, inner, outer }`.
   - Default is `0` (flush). Parent `margin` positions the child and never leaks into a nested table's inner cells.
3. **Top-Down Style Inheritance:**
   - `Table ──▶ Column (including parent groups) ──▶ Row ──▶ Cell Override (col.rows[rowKey]) ──▶ TextItem`.
4. **Borders (`border:`):**
   - Shorthands: `none`, `thin`, `thick`, `dotted`, `dashed`.
   - Per-side object: `{ top, right, bottom, left }` where each side can be a shorthand OR `{ style: none|solid|dashed|dotted, weight: "0.9pt"|thin|thick, color: "#262626"|ink|accent|muted|grid_line|rule_line }`.
5. **Typography:**
   - `font_size`: number in `pt` (e.g. `5.5`, `9.5`, `16`).
   - `font_weight`: `thin`, `extralight`, `light`, `regular`, `medium`, `semibold`, `bold`, `extrabold`, `black`, or `100`–`900`.
   - `font_style`: `normal` | `italic`.
   - `text_style` shorthand: `normal` | `bold` | `italic` | `bold_italic`.
   - `text_color`: 6-digit hex (`"#B84A39"`) or theme token (`ink`, `muted`, `accent`, `saturday_accent`).
   - `rotate`: degrees (e.g. `-90` for vertical column headers).
6. **Patterns (for note cells):**
   - `pattern`: `square` | `dot` | `lined` | `blank` (uses `spacing_mm`, default `grid.spacing_mm`).
   - A patterned cell can also hold `children:` (e.g. a floating mini-calendar `table` at `x_align: 1, y_align: 0`).
7. **Reusable Components (`components:` + YAML Anchors):**
   - Define reusable tables/cells/rows once under top-level `components:` with `&name` and reuse anywhere with `*name` or `<<: *name`.

---

## 2. Top-Level YAML Structure

```yaml
calendar:
  year: 2027
  start_date: "2027-01-01"   # Optional YYYY-MM-DD (omit both for full year)
  end_date: "2027-12-31"
  week_start: monday         # monday | sunday
  ics:                       # Optional portable public .ics calendar URLs
    - name: Holidays
      url: "https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics"
      bg_color: "#FDE2D8"    # Pastel hex only (cannot match ink / accent / saturday_accent)

paper:
  preset: slim-tall          # slim-tall (94x188mm) | b6-slim (105x176mm) | a5 (148x210mm) | custom
  # width_mm: 94             # Required only for custom
  # height_mm: 188
  # margins_mm: { top: 8, bottom: 8, inner: 9, outer: 6 }
  page_mode: single          # single | spread

grid:
  style: square              # square | dot | lined | blank
  spacing_mm: 3.55

theme:
  ink: "#262626"             # Weekday text
  muted: "#7A7770"           # Secondary labels
  accent: "#B84A39"          # Sunday text + accents
  saturday_accent: "#466982" # Saturday text
  grid_line: "#C9C4BA"       # Grid & thin borders
  rule_line: "#B0AAA0"       # Checkboxes & dots
  surface: "#FFFFFF"         # Paper background
  weekend_tint: "#F7F5F0"    # Weekend shading

goodnotes:
  hyperlinks: true
  bookmarks: true

components:                  # Optional reusable YAML anchors (&name / *name / <<: *name)
  # ...

pages:                       # Ordered list of page templates and monthly/weekly loops
  # ...
```

---

## 3. Pages, Loops, Tokens & Links

### Page Entries
- **Single page:** `{ name: "Cover", count: 1, page: { ...CellConfig } }`
- **Facing 2-page spread:** `{ name: "Tracker", left: { ...CellConfig }, right: { ...CellConfig } }`
- **Monthly loop:** `{ repeat: monthly, items: [ ...pages or nested { repeat: weekly, ... } ] }`
- **Weekly loop:** `{ repeat: weekly, name: "W{{week_num}}", left: { ... }, right: { ... } }`

### Available `{{tokens}}`
| Scope | Tokens |
|---|---|
| **Any page** | `{{year}}`, `{{date_range}}`, `{{page_index}}`, `{{page_total}}` |
| **Inside `repeat: monthly`** | + `{{month_name}}`, `{{month_short}}`, `{{day}}`, `{{weekday}}`, `{{weekday_upper}}`, `{{events}}` |
| **Inside `repeat: weekly`** | + `{{week_range}}`, `{{week_num}}` (01–53 per calendar year), `{{week_of_month}}` (1–5), `{{iso_week}}` |

### Special Calendar Row Tokens
- Inside a table with `rows: days_of_month` or `rows: days_of_week`:
  - `{{day}}` — day number (`1`–`31`). Set `badge: true` on the text item to draw the `.ics` circular pie badge (reserves a consistent box so circled and plain numbers align identically).
  - `{{weekday}}` / `{{weekday_upper}}` — 3-letter weekday (`Mon` / `MON`).
  - `{{events}}` — expands into pastel `.ics` event pills at your exact `(x_align, y_align)`.

### GoodNotes Links (`link_to:`)
- `overview` — jumps to the page containing `fill: months`
- `month` — jumps to the current month's first page
- `weeks` — jumps to the current month's first weekly spread

---

## 4. Tables, Pure Data Fillers & Ergogen Cell Overrides

### Pure Table Rows & Columns
- **`rows:`** accepts:
  - Integer `N` (e.g. `rows: 4`),
  - List of row objects (`- height: 9mm ...`),
  - Map of named rows (`group_header`, `col_header`, `days_of_month`, `days_of_week`, `footer`).
- **`columns:`** accepts:
  - Integer `N`,
  - Ergogen-style map (`sleep: { width: 2, rows: { col_header: { text: "Sleep" }, "1": { bg_color: "#FDE2D8" } } }`).
  - Nested `columns:` inside a parent group automatically computes `col_span` when the parent group sets `rows: { group_header: { text: "GOOD HABITS" } }`.
  - Column keys are **pure semantic IDs** (never auto-printed).

### The 4 Pure Data Fillers (`table.fill:`)
1. **`fill: months`** — lays out all months in the date range into `columns:` (supports integer `2`/`3` OR full column map with `border`!). Pass `month_cell: *mini_cal` to reuse your mini-calendar component.
2. **`fill: weekdays`** — 1-row table of weekday names (`chars: 2` or `3`, optional `slice: ":, 0:4"`).
3. **`fill: month_matrix`** — pure `6 × 7` day grid (no baked-in headers). Supports NumPy-style 2D `slice:` (`":, 0:4"` Mon–Thu, `":, 4:7"` Fri–Sun, `":, 0:5"` Mon–Fri, `"0:3, :"` first 3 weeks, or `[r0, r1, c0, c1]`) and `day_cell:` (`border`, `shade_weekends`, `highlight_week`, `texts`).
4. **`fill: calendar_legend`** — 1-row legend of colored circles (`dot_color`) + `.ics` calendar names.

---

## 5. Complete Minimal Working Example

```yaml
calendar:
  year: 2027
  start_date: "2027-01-01"
  end_date: "2027-12-31"
  week_start: monday

paper:
  preset: slim-tall
  page_mode: single

grid:
  style: square
  spacing_mm: 3.55

theme:
  accent: "#B84A39"
  saturday_accent: "#466982"
  weekend_tint: "#F7F5F0"

goodnotes:
  hyperlinks: true
  bookmarks: true

components:
  mini_cal: &mini_cal
    rows:
      - height: 3.2mm
        border:
          bottom: thin
        text: "{{month_short}} {{year}}"
        link_to: month
        x_align: 0
        y_align: 0.5
        font_size: 5.8
        text_style: bold
      - height: 2.5mm
        table:
          fill: weekdays
          chars: 2
          font_size: 4.3
          text_color: muted
      - height: 1fr
        table:
          fill: month_matrix
          day_cell:
            highlight_week: true
            texts:
              - text: "{{day}}"
                badge: true
                x_align: 0.5
                y_align: 0.5
                font_size: 4.9

pages:
  - name: Cover
    page:
      texts:
        - text: "{{year}}"
          x_align: 0
          y_align: 0.30
          font_size: 32
          font_weight: bold
          text_color: accent
        - text: "Weekly Journal"
          x_align: 0
          y_align: 0.43
          font_size: 16
          font_weight: bold

  - name: "{{year}} Overview"
    page:
      rows:
        - height: 9mm
          border:
            bottom: thin
          text: "{{year}} Overview"
          x_align: 0
          y_align: 1
          margin:
            bottom: 1.5pt
          font_size: 9.5
          font_weight: bold
        - height: 1fr
          margin:
            top: 3mm
          table:
            fill: months
            month_cell: *mini_cal
            columns:
              left:
                border:
                  right: thin
              right:

  - repeat: monthly
    items:
      - repeat: weekly
        name: "W{{week_num}} ({{week_range}})"
        left:
          rows:
            - height: 9mm
              border:
                bottom: thin
              texts:
                - text: "{{month_short}} {{year}} · {{week_range}}"
                  x_align: 0
                  y_align: 1
                  margin:
                    bottom: 1.5pt
                  font_size: 9.5
                  font_weight: bold
                  link_to: overview
                - text: "W{{week_num}}"
                  x_align: 1
                  y_align: 1
                  margin:
                    bottom: 1.5pt
                  font_size: 6
                  font_weight: bold
                  text_color: muted
                  bg_color: "#F7F5F0"
            - height: 1fr
              margin:
                top: 2mm
              table:
                rows: days_of_week
                columns:
                  date:
                    width: 11.5mm
                    border:
                      left: none
                      right: thin
                      bottom: thin
                    texts:
                      - text: "{{day}}"
                        badge: true
                        x_align: 0
                        y_align: 0
                        margin:
                          top: 0.8mm
                          left: 0.6mm
                        font_size: 9.5
                        font_weight: bold
                      - text: "{{weekday_upper}}"
                        x_align: 0.2
                        y_align: 0.4
                        margin:
                          left: 0.6mm
                        font_size: 5.5
                  notes:
                    width: 1fr
                    border:
                      left: none
                      bottom: thin
                    children:
                      - table:
                          margin:
                            left: 1.5mm
                            right: 0.5mm
                          rows:
                            - border:
                                bottom: dotted
                            - {}
                      - text: "{{events}}"
                        x_align: 1
                        y_align: 0
                        margin:
                          top: 0.7mm
                          right: 0.7mm
                        font_size: 5
        right:
          rows:
            - height: 9mm
              border:
                bottom: thin
              text: "Notes & Tasks"
              x_align: 0
              y_align: 1
              margin:
                bottom: 1.5pt
              font_size: 9.5
              font_weight: bold
            - height: 1fr
              margin:
                top: 2mm
              pattern: square
              border: thin
              children:
                - table:
                    <<: *mini_cal
                    width: 32mm
                    height: 24mm
                    x_align: 1
                    y_align: 0
                    bg_color: "#FFFFFF"
```

---

## 6. Validation Rules (Avoid These Common Mistakes)
- All colors must be 6-digit hex (`"#B84A39"`) or theme tokens (`ink`, `muted`, `accent`, `saturday_accent`, `grid_line`, `rule_line`, `surface`, `weekend_tint`).
- `.ics` `bg_color` must be a light pastel and **cannot** match `theme.ink`, `theme.accent`, or `theme.saturday_accent`.
- `x_align` and `y_align` must be numbers in `[0, 1]`.
- `days_of_month` and `month_matrix` require `repeat: monthly` (or `repeat: weekly`); `days_of_week` and `{{week_num}}` require `repeat: weekly`.
- Always use multi-line block YAML for readability.
