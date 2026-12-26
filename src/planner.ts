import {
  type BorderStyle,
  type CellChildConfig,
  type CellConfig,
  type GridStyle,
  type JournalConfig,
  type PageEntryConfig,
  type PageTemplateConfig,
  type PaperConfig,
  type ResolvedBorder,
  type ResolvedMargin,
  type TableColumnObjectConfig,
  type TableColumnsConfig,
  type TableConfig,
  type TableRowObjectConfig,
  type TableRowsConfig,
  type TextItemConfig,
  type TextStyle,
  type ThemeConfig,
  type WeekStart,
  parseDim,
  parseLengthMm,
  parseTrack,
  resolveBorderConfig,
  resolveColor,
  resolveMarginConfig,
} from "./schema.js";

export interface TrackSpec {
  value: number;
  unit: "mm" | "fr";
}

export interface DimSpec {
  value: number;
  unit: "pct" | "mm";
}

export interface ResolvedTextItem {
  kind: "text";
  text: string;
  x_align: number;
  y_align: number;
  margin: ResolvedMargin;
  text_color: string;
  text_style: TextStyle;
  font_size: number;
  rotate: number;
  bg_color: string | null;
  dot_color: string | null;
  badge_colors: string[];
  link_anchor: string | null;
  opacity: number;
}

export interface ResolvedTable {
  kind: "table";
  width: DimSpec;
  height: DimSpec;
  x_align: number;
  y_align: number;
  margin: ResolvedMargin;
  bg_color: string | null;
  col_tracks: TrackSpec[];
  row_tracks: TrackSpec[];
  cells: ResolvedCell[][];
}

export interface ResolvedCell {
  col_span: number;
  row_span: number;
  bg_color: string | null;
  pattern: GridStyle | null;
  spacing_mm: number;
  border: ResolvedBorder;
  children: Array<ResolvedTextItem | ResolvedTable>;
}

export interface PlannedUnit {
  kind: "single" | "spread";
  anchor: string;
  bookmark: string;
  bookmark_level: number;
  page?: ResolvedCell;
  left?: ResolvedCell;
  right?: ResolvedCell;
}

export interface JournalPlan {
  meta: {
    year: number;
    start_date: string;
    end_date: string;
    week_start: WeekStart;
    generated_at: string;
  };
  paper: PaperConfig;
  grid: JournalConfig["grid"];
  theme: ThemeConfig;
  goodnotes: JournalConfig["goodnotes"];
  units: PlannedUnit[];
}

export interface PlannedEvent {
  label: string;
  bg_color: string | null;
  text_color: string | null;
}

export interface PlannedDay {
  iso: string;
  year: number;
  month: number;
  day: number;
  weekday: number;
  day_short: string;
  month_short: string;
  is_weekend: boolean;
  is_saturday: boolean;
  is_sunday: boolean;
  is_holiday: boolean;
  badge_colors: string[];
  events: PlannedEvent[];
  in_range: boolean;
}

export interface PlannedWeek {
  iso_week: number;
  iso_year: number;
  start_iso: string;
  end_iso: string;
  range_label: string;
  days: PlannedDay[];
}

interface StyleCtx {
  x_align: number;
  y_align: number;
  margin: ResolvedMargin;
  text_color: string;
  text_style: TextStyle;
  font_size: number;
  rotate: number;
  bg_color: string | null;
  pattern: GridStyle | null;
  spacing_mm: number;
}

interface BuildContext {
  config: JournalConfig;
  rangeStartIso: string;
  rangeEndIso: string;
  dateRangeLabel: string;
  months: Array<{ year: number; month: number }>;
  monthFirstWeekAnchor: Map<string, string>;
  eventMap: Map<string, PlannedEvent[]>;
  month?: { year: number; month: number };
  week?: PlannedWeek;
  pageIndex?: number;
  pageTotal?: number;
}

const ZERO_MARGIN: ResolvedMargin = { top: 0, right: 0, bottom: 0, left: 0 };
const NO_BORDER: ResolvedBorder = { top: "none", right: "none", bottom: "none", left: "none" };

// ---- Pure UTC Date Helpers ----

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIsoDate(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dt: Date, days: number): Date {
  const next = new Date(dt.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isoWeekNumber(dt: Date): { week: number; year: number } {
  const copy = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
  const dayNum = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((copy.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, year: copy.getUTCFullYear() };
}

export function startOfWeek(dt: Date, weekStart: WeekStart): Date {
  const dow = dt.getUTCDay();
  const offset = weekStart === "monday" ? (dow + 6) % 7 : dow;
  return addDays(dt, -offset);
}

export function weekdayOrder(weekStart: WeekStart): number[] {
  return weekStart === "monday" ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function monthAnchor(year: number, month: number): string {
  return `m-${year}-${String(month).padStart(2, "0")}`;
}

function buildEventMap(config: JournalConfig): Map<string, PlannedEvent[]> {
  const map = new Map<string, PlannedEvent[]>();
  for (const ev of config.calendar.events) {
    const list = map.get(ev.date) ?? [];
    const bg = ev.bg_color ?? ev.color ?? null;
    list.push({ label: ev.label, bg_color: bg, text_color: ev.text_color ?? null });
    map.set(ev.date, list);
  }
  return map;
}

function collectBadgeColors(events: PlannedEvent[], defaultBg: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ev of events) {
    const bg = ev.bg_color ?? defaultBg;
    if (seen.has(bg)) continue;
    seen.add(bg);
    out.push(bg);
    if (out.length >= 4) break;
  }
  return out;
}

function makePlannedDay(
  dt: Date,
  config: JournalConfig,
  rangeStartIso: string,
  rangeEndIso: string,
  eventMap: Map<string, PlannedEvent[]>,
): PlannedDay {
  const iso = formatIsoDate(dt);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  const day = dt.getUTCDate();
  const weekday = dt.getUTCDay();
  const events = eventMap.get(iso) ?? [];
  return {
    iso,
    year,
    month,
    day,
    weekday,
    day_short: config.calendar.day_short_names[weekday] ?? "",
    month_short: config.calendar.month_short_names[month - 1] ?? "",
    is_weekend: config.calendar.weekend_days.includes(weekday),
    is_saturday: weekday === 6,
    is_sunday: weekday === 0,
    is_holiday: events.length > 0,
    badge_colors: collectBadgeColors(events, "#FDE2D8"),
    events,
    in_range: iso >= rangeStartIso && iso <= rangeEndIso,
  };
}

function reservedDayColor(day: { is_sunday: boolean; is_saturday: boolean }, th: ThemeConfig): string {
  if (day.is_sunday) return th.accent;
  if (day.is_saturday) return th.saturday_accent;
  return th.ink;
}

function buildWeeksForRange(
  startDt: Date,
  endDt: Date,
  config: JournalConfig,
  eventMap: Map<string, PlannedEvent[]>,
): PlannedWeek[] {
  const rangeStartIso = formatIsoDate(startDt);
  const rangeEndIso = formatIsoDate(endDt);
  const weeks: PlannedWeek[] = [];
  let cursor = startOfWeek(startDt, config.calendar.week_start);

  while (cursor.getTime() <= endDt.getTime()) {
    const days: PlannedDay[] = [];
    for (let i = 0; i < 7; i++) {
      days.push(makePlannedDay(addDays(cursor, i), config, rangeStartIso, rangeEndIso, eventMap));
    }
    const thursday = addDays(cursor, config.calendar.week_start === "monday" ? 3 : 4);
    const { week: isoWeek, year: isoYear } = isoWeekNumber(thursday);
    const first = days[0]!;
    const last = days[6]!;
    const rangeLabel =
      first.month === last.month
        ? `${first.month_short} ${first.day} – ${last.day}`
        : `${first.month_short} ${first.day} – ${last.month_short} ${last.day}`;

    weeks.push({
      iso_week: isoWeek,
      iso_year: isoYear,
      start_iso: first.iso,
      end_iso: last.iso,
      range_label: rangeLabel,
      days,
    });
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

function assignWeeksToMonths(
  weeks: PlannedWeek[],
  rangeStartIso: string,
  rangeEndIso: string,
): Map<string, PlannedWeek[]> {
  const grouped = new Map<string, PlannedWeek[]>();
  for (const wk of weeks) {
    const inRangeDays = wk.days.filter((d) => d.iso >= rangeStartIso && d.iso <= rangeEndIso);
    const anchorDay = inRangeDays[0] ?? wk.days[0]!;
    const key = monthKey(anchorDay.year, anchorDay.month);
    const list = grouped.get(key) ?? [];
    list.push(wk);
    grouped.set(key, list);
  }
  return grouped;
}

function formatDateRangeLabel(startIso: string, endIso: string, config: JournalConfig): string {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  const sMon = config.calendar.month_short_names[s.getUTCMonth()];
  const eMon = config.calendar.month_short_names[e.getUTCMonth()];
  return `${sMon} ${s.getUTCDate()}, ${s.getUTCFullYear()} – ${eMon} ${e.getUTCDate()}, ${e.getUTCFullYear()}`;
}

function expandTokens(template: string, ctx: BuildContext): string {
  return template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, token: string) => {
    switch (token) {
      case "year":
        return String(ctx.config.calendar.year);
      case "date_range":
        return ctx.dateRangeLabel;
      case "page_index":
        return String(ctx.pageIndex ?? 1);
      case "page_total":
        return String(ctx.pageTotal ?? 1);
      case "month_name":
        return ctx.month ? (ctx.config.calendar.month_names[ctx.month.month - 1] ?? "") : "";
      case "month_short":
        return ctx.month ? (ctx.config.calendar.month_short_names[ctx.month.month - 1] ?? "") : "";
      case "week_range":
        return ctx.week?.range_label ?? "";
      case "iso_week":
        return ctx.week ? String(ctx.week.iso_week).padStart(2, "0") : "";
      default:
        return "";
    }
  });
}

function resolveLinkTarget(linkTo: string | undefined, ctx: BuildContext): string | null {
  if (!linkTo) return null;
  if (linkTo === "overview") return "overview";
  if (linkTo === "month" && ctx.month) return monthAnchor(ctx.month.year, ctx.month.month);
  if (linkTo === "weeks" && ctx.month) {
    return ctx.monthFirstWeekAnchor.get(monthKey(ctx.month.year, ctx.month.month)) ?? null;
  }
  return linkTo;
}

function defaultStyle(config: JournalConfig): StyleCtx {
  return {
    x_align: 0,
    y_align: 0.5,
    margin: { ...ZERO_MARGIN },
    text_color: config.theme.ink,
    text_style: "normal",
    font_size: 6,
    rotate: 0,
    bg_color: null,
    pattern: null,
    spacing_mm: config.grid.spacing_mm,
  };
}

function mergeStyle(
  base: StyleCtx,
  patch: Partial<{
    x_align: number;
    y_align: number;
    margin: ResolvedMargin;
    text_color: string;
    text_style: TextStyle;
    font_size: number;
    rotate: number;
    bg_color: string | null;
    pattern: GridStyle | null;
    spacing_mm: number;
  }>,
): StyleCtx {
  return {
    x_align: patch.x_align ?? base.x_align,
    y_align: patch.y_align ?? base.y_align,
    margin: patch.margin ?? base.margin,
    text_color: patch.text_color ?? base.text_color,
    text_style: patch.text_style ?? base.text_style,
    font_size: patch.font_size ?? base.font_size,
    rotate: patch.rotate ?? base.rotate,
    bg_color: patch.bg_color !== undefined ? patch.bg_color : base.bg_color,
    pattern: patch.pattern !== undefined ? patch.pattern : base.pattern,
    spacing_mm: patch.spacing_mm ?? base.spacing_mm,
  };
}

function makeText(
  text: string,
  style: StyleCtx,
  overrides: Partial<ResolvedTextItem> = {},
): ResolvedTextItem {
  return {
    kind: "text",
    text,
    x_align: overrides.x_align ?? style.x_align,
    y_align: overrides.y_align ?? style.y_align,
    margin: overrides.margin ?? style.margin,
    text_color: overrides.text_color ?? style.text_color,
    text_style: overrides.text_style ?? style.text_style,
    font_size: overrides.font_size ?? style.font_size,
    rotate: overrides.rotate ?? style.rotate,
    bg_color: overrides.bg_color ?? null,
    dot_color: overrides.dot_color ?? null,
    badge_colors: overrides.badge_colors ?? [],
    link_anchor: overrides.link_anchor ?? null,
    opacity: overrides.opacity ?? 1,
  };
}

function emptyCell(overrides: Partial<ResolvedCell> = {}): ResolvedCell {
  return {
    col_span: overrides.col_span ?? 1,
    row_span: overrides.row_span ?? 1,
    bg_color: overrides.bg_color ?? null,
    pattern: overrides.pattern ?? null,
    spacing_mm: overrides.spacing_mm ?? 3.55,
    border: overrides.border ?? { ...NO_BORDER },
    children: overrides.children ?? [],
  };
}

// ---- Calendar Data Generators (pure Cell/Table emitters) ----

function buildMiniCalendarTable(
  year: number,
  month: number,
  ctx: BuildContext,
  opts: {
    compact: boolean;
    highlightIsos?: Set<string>;
    width?: DimSpec;
    height?: DimSpec;
    x_align?: number;
    y_align?: number;
    margin?: ResolvedMargin;
    bg_color?: string | null;
  },
): ResolvedTable {
  const { config, eventMap } = ctx;
  const th = config.theme;
  const fs = opts.compact ? 4.9 : 5.8;
  const titleFs = opts.compact ? 5.8 : 7.0;
  const order = weekdayOrder(config.calendar.week_start);
  const headers = order.map((d) => (config.calendar.day_short_names[d] ?? "").slice(0, 2));
  const totalDays = daysInMonth(year, month);
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadingBlanks = order.indexOf(firstDow);

  const dayCells: Array<PlannedDay | null> = [];
  for (let i = 0; i < leadingBlanks; i++) dayCells.push(null);
  for (let d = 1; d <= totalDays; d++) {
    dayCells.push(
      makePlannedDay(new Date(Date.UTC(year, month - 1, d)), config, ctx.rangeStartIso, ctx.rangeEndIso, eventMap),
    );
  }
  // Always pad to 6 full weeks (42 cells) so every month has identical row spacing!
  while (dayCells.length < 42) dayCells.push(null);

  const weekCount = 6;
  const base = defaultStyle(config);
  const titleStr = `${config.calendar.month_short_names[month - 1]} ${year}`;

  const rows: ResolvedCell[][] = [];
  const rowTracks: TrackSpec[] = [];

  // Row 0: Month title (spans all 7 columns)
  rowTracks.push({ value: opts.compact ? 3.2 : 4.2, unit: "mm" });
  rows.push([
    emptyCell({
      col_span: 7,
      border: { top: "none", right: "none", bottom: "thin", left: "none" },
      children: [
        makeText(titleStr, base, {
          x_align: 0,
          y_align: 0.5,
          font_size: titleFs,
          text_style: "bold",
          text_color: th.ink,
          link_anchor: monthAnchor(year, month),
        }),
      ],
    }),
  ]);

  // Row 1: Weekday headers
  rowTracks.push({ value: opts.compact ? 2.6 : 3.2, unit: "mm" });
  rows.push(
    headers.map((h) =>
      emptyCell({
        children: [
          makeText(h, base, {
            x_align: 0.5,
            y_align: 0.5,
            font_size: fs * 0.88,
            text_color: th.muted,
          }),
        ],
      }),
    ),
  );

  // Rows 2..N: Day grid
  for (let w = 0; w < weekCount; w++) {
    rowTracks.push({ value: 1, unit: "fr" });
    const row: ResolvedCell[] = [];
    for (let c = 0; c < 7; c++) {
      const d = dayCells[w * 7 + c];
      if (!d) {
        row.push(emptyCell());
        continue;
      }
      const clr = reservedDayColor(d, th);
      const inWeek = opts.highlightIsos?.has(d.iso) ?? false;
      row.push(
        emptyCell({
          bg_color: inWeek && d.badge_colors.length === 0 ? th.weekend_tint : null,
          children: [
            makeText(String(d.day), base, {
              x_align: 0.5,
              y_align: 0.5,
              font_size: fs,
              text_style: d.badge_colors.length > 0 || inWeek ? "bold" : "normal",
              text_color: clr,
              badge_colors: d.badge_colors,
            }),
          ],
        }),
      );
    }
    rows.push(row);
  }

  return {
    kind: "table",
    width: opts.width ?? { value: 100, unit: "pct" },
    height: opts.height ?? { value: 100, unit: "pct" },
    x_align: opts.x_align ?? 0.5,
    y_align: opts.y_align ?? 0.5,
    margin: opts.margin ?? { ...ZERO_MARGIN },
    bg_color: opts.bg_color ?? null,
    col_tracks: Array.from({ length: 7 }, () => ({ value: 1, unit: "fr" as const })),
    row_tracks: rowTracks,
    cells: rows,
  };
}

function buildMonthsTable(tbl: TableConfig, ctx: BuildContext): ResolvedTable {
  const cols = typeof tbl.columns === "number" ? tbl.columns : 3;
  const rowCount = Math.max(1, Math.ceil(ctx.months.length / cols));
  const compact = cols >= 3;
  const gutterMm = compact ? 1.2 : 1.8;

  const rowTracks: TrackSpec[] = Array.from({ length: rowCount }, () => ({ value: 1, unit: "fr" as const }));
  const cells: ResolvedCell[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const row: ResolvedCell[] = [];
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const m = ctx.months[idx];
      if (!m) {
        row.push(emptyCell());
        continue;
      }
      const mini = buildMiniCalendarTable(m.year, m.month, ctx, {
        compact,
        margin: {
          top: r === 0 ? 0 : gutterMm,
          bottom: r === rowCount - 1 ? 0 : gutterMm,
          left: c === 0 ? 0 : gutterMm,
          right: c === cols - 1 ? 0 : gutterMm,
        },
      });
      row.push(emptyCell({ children: [mini] }));
    }
    cells.push(row);
  }

  return {
    kind: "table",
    width: parseDim(tbl.width, "table.width"),
    height: parseDim(tbl.height, "table.height"),
    x_align: tbl.x_align ?? 0.5,
    y_align: tbl.y_align ?? 0.5,
    margin: resolveMarginConfig(tbl.margin, "table.margin"),
    bg_color: resolveColor(tbl.bg_color, ctx.config.theme, "table.bg_color") ?? null,
    col_tracks: Array.from({ length: cols }, () => ({ value: 1, unit: "fr" as const })),
    row_tracks: rowTracks,
    cells,
  };
}

function buildCalendarLegendTable(tbl: TableConfig, ctx: BuildContext): ResolvedTable {
  const legend = ctx.config.calendar.calendars;
  const base = defaultStyle(ctx.config);
  const cols = Math.max(1, legend.length);

  const row: ResolvedCell[] =
    legend.length > 0
      ? legend.map((item) =>
          emptyCell({
            children: [
              makeText(item.name, base, {
                x_align: 0,
                y_align: 0.65,
                font_size: 5.5,
                text_color: ctx.config.theme.muted,
                dot_color: item.bg_color,
              }),
            ],
          }),
        )
      : [emptyCell()];

  return {
    kind: "table",
    width: parseDim(tbl.width, "table.width"),
    height: parseDim(tbl.height, "table.height"),
    x_align: tbl.x_align ?? 0,
    y_align: tbl.y_align ?? 0.5,
    margin: resolveMarginConfig(tbl.margin, "table.margin"),
    bg_color: resolveColor(tbl.bg_color, ctx.config.theme, "table.bg_color") ?? null,
    col_tracks: Array.from({ length: cols }, () => ({ value: 1, unit: "fr" as const })),
    row_tracks: [{ value: 1, unit: "fr" }],
    cells: [row],
  };
}

function buildMonthCalendarTable(tbl: TableConfig, ctx: BuildContext): ResolvedTable {
  const { config, eventMap } = ctx;
  const th = config.theme;
  const year = ctx.month!.year;
  const month = ctx.month!.month;
  const half = tbl.half ?? "full";
  const colStart = half === "right" ? 4 : 0;
  const colCount = half === "left" ? 4 : half === "right" ? 3 : 7;

  const order = weekdayOrder(config.calendar.week_start);
  const headers = order.map((d) => (config.calendar.day_short_names[d] ?? "").slice(0, 2));
  const totalDays = daysInMonth(year, month);
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadingBlanks = order.indexOf(firstDow);

  const dayCells: Array<PlannedDay | null> = [];
  for (let i = 0; i < leadingBlanks; i++) dayCells.push(null);
  for (let d = 1; d <= totalDays; d++) {
    dayCells.push(
      makePlannedDay(new Date(Date.UTC(year, month - 1, d)), config, ctx.rangeStartIso, ctx.rangeEndIso, eventMap),
    );
  }
  // Always pad to 6 full weeks (42 cells) so every month has identical row spacing!
  while (dayCells.length < 42) dayCells.push(null);

  const weekCount = 6;
  const base = defaultStyle(config);
  const rowTracks: TrackSpec[] = [
    { value: 4.5, unit: "mm" },
    ...Array.from({ length: weekCount }, () => ({ value: 1, unit: "fr" as const })),
  ];
  const rows: ResolvedCell[][] = [];

  // Weekday header row
  rows.push(
    Array.from({ length: colCount }, (_, i) =>
      emptyCell({
        children: [
          makeText(headers[colStart + i] ?? "", base, {
            x_align: 0.5,
            y_align: 0.5,
            font_size: 6,
            text_style: "bold",
            text_color: th.muted,
          }),
        ],
      }),
    ),
  );

  const cellBorder: ResolvedBorder = { top: "thin", right: "thin", bottom: "thin", left: "thin" };
  for (let w = 0; w < weekCount; w++) {
    const row: ResolvedCell[] = [];
    for (let i = 0; i < colCount; i++) {
      const d = dayCells[w * 7 + colStart + i];
      if (!d) {
        row.push(emptyCell({ border: cellBorder }));
        continue;
      }
      const clr = reservedDayColor(d, th);
      const children: ResolvedTextItem[] = [
        makeText(String(d.day), base, {
          x_align: 0,
          y_align: 0,
          margin: { top: 0.7, right: 0.7, bottom: 0.7, left: 0.7 },
          font_size: 6.5,
          text_style: "bold",
          text_color: clr,
          badge_colors: d.badge_colors,
        }),
      ];
      d.events.slice(0, 2).forEach((ev, idx) => {
        children.push(
          makeText(ev.label, base, {
            x_align: 0,
            y_align: idx === 0 ? 0.45 : 0.78,
            margin: { top: 0.5, right: 0.7, bottom: 0.5, left: 0.7 },
            font_size: 4.5,
            text_color: th.ink,
            bg_color: ev.bg_color ?? th.weekend_tint,
          }),
        );
      });
      row.push(
        emptyCell({
          bg_color: d.is_weekend ? th.weekend_tint : null,
          border: cellBorder,
          children,
        }),
      );
    }
    rows.push(row);
  }

  return {
    kind: "table",
    width: parseDim(tbl.width, "table.width"),
    height: parseDim(tbl.height, "table.height"),
    x_align: tbl.x_align ?? 0.5,
    y_align: tbl.y_align ?? 0.5,
    margin: resolveMarginConfig(tbl.margin, "table.margin"),
    bg_color: resolveColor(tbl.bg_color, th, "table.bg_color") ?? null,
    col_tracks: Array.from({ length: colCount }, () => ({ value: 1, unit: "fr" as const })),
    row_tracks: rowTracks,
    cells: rows,
  };
}

function buildWeekDaysTable(tbl: TableConfig, ctx: BuildContext): ResolvedTable {
  const { config } = ctx;
  const th = config.theme;
  const wk = ctx.week!;
  const base = defaultStyle(config);

  const rows: ResolvedCell[][] = wk.days.map((d) => {
    const clr = reservedDayColor(d, th);
    const bg = d.is_weekend ? th.weekend_tint : null;
    const opacity = d.in_range ? 1 : 0.45;

    const dateCell = emptyCell({
      bg_color: bg,
      border: { top: "none", right: "thin", bottom: "thin", left: "none" },
      children: [
        makeText(String(d.day), base, {
          x_align: 0,
          y_align: 0,
          margin: { top: 0.8, right: 0.5, bottom: 0, left: 0.6 },
          font_size: d.badge_colors.length > 0 ? 9 : 10,
          text_style: "bold",
          text_color: clr,
          badge_colors: d.badge_colors,
          opacity,
        }),
        makeText(d.day_short.toUpperCase(), base, {
          x_align: 0,
          y_align: 0.55,
          margin: { top: 0, right: 0.5, bottom: 0, left: 0.6 },
          font_size: 5.5,
          text_color: d.is_weekend ? clr : th.muted,
          opacity,
        }),
      ],
    });

    // Right writing cell: nested 2-row table so the Hobonichi dotted midline is pure table border!
    const topHalfChildren: ResolvedTextItem[] = d.events.slice(0, 2).map((ev, idx) =>
      makeText(ev.label, base, {
        x_align: 1,
        y_align: idx === 0 ? 0 : 0.75,
        margin: { top: 0.7, right: 0.7, bottom: 0.4, left: 0.7 },
        font_size: 5,
        text_color: th.ink,
        bg_color: ev.bg_color ?? th.weekend_tint,
      }),
    );

    const writingSubTable: ResolvedTable = {
      kind: "table",
      width: { value: 100, unit: "pct" },
      height: { value: 100, unit: "pct" },
      x_align: 0.5,
      y_align: 0.5,
      margin: { top: 0, right: 0.5, bottom: 0, left: 1.5 },
      bg_color: null,
      col_tracks: [{ value: 1, unit: "fr" }],
      row_tracks: [
        { value: 1, unit: "fr" },
        { value: 1, unit: "fr" },
      ],
      cells: [
        [
          emptyCell({
            border: { top: "none", right: "none", bottom: "dotted", left: "none" },
            children: topHalfChildren,
          }),
        ],
        [emptyCell()],
      ],
    };

    const writingCell = emptyCell({
      bg_color: bg,
      border: { top: "none", right: "none", bottom: "thin", left: "none" },
      children: [writingSubTable],
    });

    return [dateCell, writingCell];
  });

  return {
    kind: "table",
    width: parseDim(tbl.width, "table.width"),
    height: parseDim(tbl.height, "table.height"),
    x_align: tbl.x_align ?? 0.5,
    y_align: tbl.y_align ?? 0.5,
    margin: resolveMarginConfig(tbl.margin, "table.margin"),
    bg_color: resolveColor(tbl.bg_color, th, "table.bg_color") ?? null,
    col_tracks: [
      { value: 11.5, unit: "mm" },
      { value: 1, unit: "fr" },
    ],
    row_tracks: Array.from({ length: 7 }, () => ({ value: 1, unit: "fr" as const })),
    cells: rows,
  };
}

// ---- Recursive Column & General Table Builder ----

interface LeafCol {
  key: string;
  name: string;
  width: TrackSpec;
  label: "horizontal" | "vertical";
  border: ResolvedBorder;
  style: StyleCtx;
  toneColor: string | null;
  rowOverrides: Record<string, CellConfig>;
}

interface GroupHeaderSpan {
  name: string;
  startIndex: number;
  span: number;
  border: ResolvedBorder;
  style: StyleCtx;
}

interface NormColNode {
  key: string;
  name: string;
  cfg: TableColumnObjectConfig;
  children: NormColNode[];
}

function normalizeColumnTree(
  raw: TableColumnsConfig,
  ctx: BuildContext,
): NormColNode[] {
  if (raw === "days_of_week") {
    const order = weekdayOrder(ctx.config.calendar.week_start);
    return order.map((dow) => {
      const name = (ctx.config.calendar.day_short_names[dow] ?? "").slice(0, 2);
      const toneColor =
        dow === 0
          ? ctx.config.theme.accent
          : dow === 6
            ? ctx.config.theme.saturday_accent
            : undefined;
      return {
        key: name,
        name,
        cfg: { name, text_color: toneColor },
        children: [],
      };
    });
  }
  if (typeof raw === "number") {
    return Array.from({ length: raw }, (_, i) => ({
      key: String(i + 1),
      name: "",
      cfg: {},
      children: [],
    }));
  }
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) => {
      if (typeof entry === "string") {
        const name = expandTokens(entry, ctx);
        return { key: name || String(idx + 1), name, cfg: { name }, children: [] };
      }
      const name = expandTokens(entry.name ?? "", ctx);
      return {
        key: name || String(idx + 1),
        name,
        cfg: entry,
        children: entry.columns ? normalizeColumnTree(entry.columns, ctx) : [],
      };
    });
  }
  // Ergogen-style map: { Sleep: { width: 2, rows: { ... } }, Ran: {} }
  return Object.entries(raw).map(([key, val]) => {
    const cfg: TableColumnObjectConfig = val ?? {};
    const name = expandTokens(cfg.name ?? key, ctx);
    return {
      key,
      name,
      cfg,
      children: cfg.columns ? normalizeColumnTree(cfg.columns, ctx) : [],
    };
  });
}

function columnTreeDepth(nodes: NormColNode[]): number {
  let max = 1;
  for (const n of nodes) {
    if (n.children.length > 0) {
      max = Math.max(max, 1 + columnTreeDepth(n.children));
    }
  }
  return max;
}

function flattenColumns(
  nodes: NormColNode[],
  tableStyle: StyleCtx,
  defaultColBorder: ResolvedBorder,
  ctx: BuildContext,
): { leaves: LeafCol[]; groupTiers: GroupHeaderSpan[][] } {
  const th = ctx.config.theme;
  const maxDepth = columnTreeDepth(nodes);
  const groupTiers: GroupHeaderSpan[][] = Array.from({ length: Math.max(0, maxDepth - 1) }, () => []);
  const leaves: LeafCol[] = [];

  const applyColStyle = (parent: StyleCtx, cfg: TableColumnObjectConfig): StyleCtx =>
    mergeStyle(parent, {
      x_align: cfg.x_align,
      y_align: cfg.y_align,
      margin: cfg.margin ? resolveMarginConfig(cfg.margin, "column.margin") : undefined,
      text_color: resolveColor(cfg.text_color, th, "column.text_color"),
      text_style: cfg.text_style,
      font_size: cfg.font_size,
      rotate: cfg.rotate,
      bg_color: cfg.bg_color !== undefined ? (resolveColor(cfg.bg_color, th, "column.bg_color") ?? null) : undefined,
      pattern: cfg.pattern,
      spacing_mm: cfg.spacing_mm,
    });

  const walk = (
    node: NormColNode,
    level: number,
    parentStyle: StyleCtx,
    parentLabel: "horizontal" | "vertical" | undefined,
    inheritLeft: BorderStyle | undefined,
    inheritRight: BorderStyle | undefined,
  ): number => {
    const style = applyColStyle(parentStyle, node.cfg);
    const label = node.cfg.label ?? parentLabel;
    const ownBorder = node.cfg.border ? resolveBorderConfig(node.cfg.border, "column.border") : undefined;

    if (node.children.length === 0) {
      const b: ResolvedBorder = {
        top: ownBorder?.top ?? defaultColBorder.top,
        bottom: ownBorder?.bottom ?? defaultColBorder.bottom,
        left: ownBorder?.left ?? inheritLeft ?? defaultColBorder.left,
        right: ownBorder?.right ?? inheritRight ?? defaultColBorder.right,
      };
      leaves.push({
        key: node.key,
        name: node.name,
        width: parseTrack(node.cfg.width, `column["${node.key}"].width`),
        label: label ?? "horizontal",
        border: b,
        style,
        toneColor: resolveColor(node.cfg.text_color, th, "column.text_color") ?? null,
        rowOverrides: node.cfg.rows ?? {},
      });
      return 1;
    }

    const startIdx = leaves.length;
    let span = 0;
    node.children.forEach((child, i) => {
      const isFirst = i === 0;
      const isLast = i === node.children.length - 1;
      const childLeft = isFirst ? (ownBorder?.left ?? inheritLeft) : undefined;
      const childRight = isLast ? (ownBorder?.right ?? inheritRight) : undefined;
      span += walk(child, level + 1, style, label, childLeft, childRight);
    });

    if (level < groupTiers.length) {
      groupTiers[level]!.push({
        name: node.name,
        startIndex: startIdx,
        span,
        border: {
          top: ownBorder?.top ?? "none",
          bottom: level === 0 ? "thick" : "thin",
          left: ownBorder?.left ?? inheritLeft ?? "none",
          right: ownBorder?.right ?? inheritRight ?? "none",
        },
        style,
      });
    }
    return span;
  };

  for (const n of nodes) {
    walk(n, 0, tableStyle, undefined, undefined, undefined);
  }
  return { leaves, groupTiers };
}

interface NormRow {
  key: string;
  label: string;
  sublabel: string;
  height: TrackSpec;
  shaded: boolean;
  toneColor: string | null;
  cfg: TableRowObjectConfig;
}

function normalizeRows(
  raw: TableRowsConfig | undefined,
  ctx: BuildContext,
): { rows: NormRow[]; hasRowLabelCol: boolean; defaultRowLabel: string; defaultRowLabelWidthMm: number } {
  const th = ctx.config.theme;
  if (raw === undefined) {
    return { rows: [{ key: "1", label: "", sublabel: "", height: { value: 1, unit: "fr" }, shaded: false, toneColor: null, cfg: {} }], hasRowLabelCol: false, defaultRowLabel: "", defaultRowLabelWidthMm: 0 };
  }
  if (raw === "days_of_month") {
    const y = ctx.month!.year;
    const m = ctx.month!.month;
    const total = daysInMonth(y, m);
    const out: NormRow[] = [];
    for (let d = 1; d <= total; d++) {
      const day = makePlannedDay(new Date(Date.UTC(y, m - 1, d)), ctx.config, ctx.rangeStartIso, ctx.rangeEndIso, ctx.eventMap);
      out.push({
        key: String(d),
        label: String(day.day),
        sublabel: day.day_short.slice(0, 2),
        height: { value: 1, unit: "fr" },
        shaded: day.is_weekend || day.is_holiday,
        toneColor: day.is_holiday || day.is_sunday ? th.accent : day.is_saturday ? th.saturday_accent : th.ink,
        cfg: {},
      });
    }
    return { rows: out, hasRowLabelCol: true, defaultRowLabel: "DAY", defaultRowLabelWidthMm: 11 };
  }
  if (raw === "days_of_week") {
    const out: NormRow[] = ctx.week!.days.map((day) => ({
      key: String(day.day),
      label: String(day.day),
      sublabel: day.day_short.slice(0, 2),
      height: { value: 1, unit: "fr" },
      shaded: day.is_weekend || day.is_holiday,
      toneColor: day.is_holiday || day.is_sunday ? th.accent : day.is_saturday ? th.saturday_accent : th.ink,
      cfg: {},
    }));
    return { rows: out, hasRowLabelCol: true, defaultRowLabel: "DAY", defaultRowLabelWidthMm: 11 };
  }
  if (typeof raw === "number") {
    return {
      rows: Array.from({ length: raw }, (_, i) => ({
        key: String(i + 1),
        label: "",
        sublabel: "",
        height: { value: 1, unit: "fr" },
        shaded: false,
        toneColor: null,
        cfg: {},
      })),
      hasRowLabelCol: false,
      defaultRowLabel: "",
      defaultRowLabelWidthMm: 0,
    };
  }
  if (Array.isArray(raw)) {
    const hasNamedStrings = raw.some((r) => typeof r === "string" || (typeof r === "object" && r.name));
    const rows: NormRow[] = raw.map((entry, idx) => {
      if (typeof entry === "string") {
        const lbl = expandTokens(entry, ctx);
        return { key: lbl || String(idx + 1), label: lbl, sublabel: "", height: { value: 1, unit: "fr" }, shaded: false, toneColor: null, cfg: {} };
      }
      const lbl = entry.name ? expandTokens(entry.name, ctx) : "";
      return {
        key: lbl || String(idx + 1),
        label: lbl,
        sublabel: "",
        height: parseTrack(entry.height, `rows[${idx}].height`),
        shaded: false,
        toneColor: null,
        cfg: entry,
      };
    });
    return { rows, hasRowLabelCol: hasNamedStrings, defaultRowLabel: "", defaultRowLabelWidthMm: hasNamedStrings ? 18 : 0 };
  }
  // Map of rows: { header: { height: "9mm", ... }, body: { height: "1fr", ... } }
  const entries = Object.entries(raw);
  const rows: NormRow[] = entries.map(([key, val]) => {
    const cfg: TableRowObjectConfig = val ?? {};
    const lbl = cfg.name !== undefined ? expandTokens(cfg.name, ctx) : "";
    return {
      key,
      label: lbl,
      sublabel: "",
      height: parseTrack(cfg.height, `rows["${key}"].height`),
      shaded: false,
      toneColor: null,
      cfg,
    };
  });
  const hasNamed = rows.some((r) => r.label !== "");
  return { rows, hasRowLabelCol: hasNamed, defaultRowLabel: "", defaultRowLabelWidthMm: hasNamed ? 18 : 0 };
}

function buildTextItem(
  raw: TextItemConfig,
  inherited: StyleCtx,
  ctx: BuildContext,
): ResolvedTextItem {
  const th = ctx.config.theme;
  return {
    kind: "text",
    text: expandTokens(raw.text, ctx),
    x_align: raw.x_align ?? inherited.x_align,
    y_align: raw.y_align ?? inherited.y_align,
    margin: raw.margin ? resolveMarginConfig(raw.margin, "text.margin") : inherited.margin,
    text_color: resolveColor(raw.text_color, th, "text.text_color") ?? inherited.text_color,
    text_style: raw.text_style ?? inherited.text_style,
    font_size: raw.font_size ?? inherited.font_size,
    rotate: raw.rotate ?? inherited.rotate,
    bg_color: resolveColor(raw.bg_color, th, "text.bg_color") ?? null,
    dot_color: resolveColor(raw.dot_color, th, "text.dot_color") ?? null,
    badge_colors: [],
    link_anchor: resolveLinkTarget(raw.link_to, ctx),
    opacity: raw.opacity ?? 1,
  };
}

function buildCellFromConfig(
  cfg: CellConfig,
  inherited: StyleCtx,
  defaultBorder: ResolvedBorder,
  ctx: BuildContext,
  side: "left" | "right" = "right",
): ResolvedCell {
  const th = ctx.config.theme;
  const style = mergeStyle(inherited, {
    x_align: cfg.x_align,
    y_align: cfg.y_align,
    margin: cfg.margin !== undefined ? resolveMarginConfig(cfg.margin, "cell.margin", side) : undefined,
    text_color: resolveColor(cfg.text_color, th, "cell.text_color"),
    text_style: cfg.text_style,
    font_size: cfg.font_size,
    rotate: cfg.rotate,
    bg_color: cfg.bg_color !== undefined ? (resolveColor(cfg.bg_color, th, "cell.bg_color") ?? null) : undefined,
    pattern: cfg.pattern !== undefined ? cfg.pattern : undefined,
    spacing_mm: cfg.spacing_mm,
  });

  const border = cfg.border
    ? resolveBorderConfig(cfg.border, "cell.border", defaultBorder)
    : { ...defaultBorder };

  const children: Array<ResolvedTextItem | ResolvedTable> = [];

  if (cfg.text !== undefined) {
    children.push(makeText(expandTokens(cfg.text, ctx), style));
  }
  if (cfg.texts) {
    for (const t of cfg.texts) {
      children.push(buildTextItem(t, style, ctx));
    }
  }
  if (cfg.table) {
    const tblCfg: TableConfig =
      cfg.margin !== undefined && cfg.table.margin === undefined
        ? { ...cfg.table, margin: cfg.margin }
        : cfg.table;
    children.push(buildTable(tblCfg, style, ctx, side));
  }
  if (cfg.fill !== undefined || cfg.rows !== undefined || cfg.columns !== undefined) {
    children.push(
      buildTable(
        {
          fill: cfg.fill,
          rows: cfg.rows,
          columns: cfg.columns,
          half: cfg.half,
          row_label: cfg.row_label,
          row_label_width: cfg.row_label_width,
          header_height: cfg.header_height,
          margin: cfg.margin,
        },
        style,
        ctx,
        side,
      ),
    );
  }
  if (cfg.children) {
    for (const ch of cfg.children as CellChildConfig[]) {
      if ("table" in ch && ch.table !== undefined) {
        children.push(buildTable(ch.table, style, ctx, side));
      } else {
        children.push(buildTextItem(ch as TextItemConfig, style, ctx));
      }
    }
  }

  return {
    col_span: 1,
    row_span: 1,
    bg_color: style.bg_color,
    pattern: style.pattern,
    spacing_mm: style.spacing_mm,
    border,
    children,
  };
}

function buildTable(
  tbl: TableConfig,
  inherited: StyleCtx,
  ctx: BuildContext,
  side: "left" | "right" = "right",
): ResolvedTable {
  const th = ctx.config.theme;

  if (tbl.fill === "months") return buildMonthsTable(tbl, ctx);
  if (tbl.fill === "calendar_legend") return buildCalendarLegendTable(tbl, ctx);
  if (tbl.fill === "month_calendar") return buildMonthCalendarTable(tbl, ctx);
  if (tbl.fill === "week_days") return buildWeekDaysTable(tbl, ctx);
  if (tbl.fill === "mini_calendar") {
    const wk = ctx.week!;
    const mid = wk.days[3]!;
    const m = ctx.month ?? { year: mid.year, month: mid.month };
    const hl = new Set(wk.days.map((d) => d.iso));
    return buildMiniCalendarTable(m.year, m.month, ctx, {
      compact: true,
      highlightIsos: hl,
      width: parseDim(tbl.width, "table.width"),
      height: parseDim(tbl.height, "table.height"),
      x_align: tbl.x_align ?? 0.5,
      y_align: tbl.y_align ?? 0.5,
      margin: resolveMarginConfig(tbl.margin, "table.margin", side),
      bg_color: resolveColor(tbl.bg_color, th, "table.bg_color") ?? null,
    });
  }

  const tableStyle = mergeStyle(inherited, {
    x_align: tbl.x_align,
    y_align: tbl.y_align,
    text_color: resolveColor(tbl.text_color, th, "table.text_color"),
    text_style: tbl.text_style,
    font_size: tbl.font_size,
    rotate: tbl.rotate,
    bg_color: tbl.bg_color !== undefined ? (resolveColor(tbl.bg_color, th, "table.bg_color") ?? null) : undefined,
    pattern: tbl.pattern,
    spacing_mm: tbl.spacing_mm,
  });

  const isLayoutOnly = tbl.columns === undefined;
  const colNodes = normalizeColumnTree(tbl.columns ?? 1, ctx);
  const defaultCellBorder: ResolvedBorder = tbl.border
    ? resolveBorderConfig(tbl.border, "table.border")
    : isLayoutOnly
      ? { ...NO_BORDER }
      : { top: "none", right: "none", bottom: "thin", left: "thin" };

  const { leaves, groupTiers } = flattenColumns(colNodes, tableStyle, defaultCellBorder, ctx);
  const { rows: normRows, hasRowLabelCol, defaultRowLabel, defaultRowLabelWidthMm } = normalizeRows(
    tbl.rows,
    ctx,
  );

  const labelColWidthMm = tbl.row_label_width
    ? parseLengthMm(tbl.row_label_width, "table.row_label_width")
    : hasRowLabelCol
      ? defaultRowLabelWidthMm
      : 0;
  const useLabelCol = labelColWidthMm > 0;
  const rowLabelTitle = tbl.row_label !== undefined ? expandTokens(tbl.row_label, ctx) : defaultRowLabel;

  const colTracks: TrackSpec[] = [
    ...(useLabelCol ? [{ value: labelColWidthMm, unit: "mm" as const }] : []),
    ...leaves.map((l) => l.width),
  ];

  const rowTracks: TrackSpec[] = [];
  const gridCells: ResolvedCell[][] = [];

  const hasAnyColName = leaves.some((l) => l.name !== "") || (useLabelCol && rowLabelTitle !== "");
  const hasVerticalCol = leaves.some((l) => l.label === "vertical" && l.name !== "");

  // Emit parent column-group header tiers (using real col_span cells!)
  for (let lvl = 0; lvl < groupTiers.length; lvl++) {
    const tier = groupTiers[lvl]!;
    rowTracks.push({ value: 4.6, unit: "mm" });
    const row: ResolvedCell[] = [];
    if (useLabelCol) row.push(emptyCell());

    let cursor = 0;
    for (const g of tier) {
      while (cursor < g.startIndex) {
        row.push(emptyCell());
        cursor++;
      }
      row.push(
        emptyCell({
          col_span: g.span,
          bg_color: g.style.bg_color,
          border: g.border,
          children: [
            makeText(g.name.toUpperCase(), g.style, {
              x_align: g.style.x_align === 0 ? 0.5 : g.style.x_align,
              y_align: 0.5,
              font_size: 5.3,
              text_style: g.style.text_style === "normal" ? "bold" : g.style.text_style,
              text_color: lvl === 0 ? g.style.text_color : th.muted,
            }),
          ],
        }),
      );
      cursor += g.span;
    }
    while (cursor < leaves.length) {
      row.push(emptyCell());
      cursor++;
    }
    gridCells.push(row);
  }

  // Emit column header row (when columns have names or row_label is set)
  if (hasAnyColName || tbl.header_height !== undefined) {
    const hdrH = tbl.header_height
      ? parseLengthMm(tbl.header_height, "table.header_height")
      : hasVerticalCol
        ? 17
        : 5.5;
    rowTracks.push({ value: hdrH, unit: "mm" });
    const hdrRow: ResolvedCell[] = [];
    if (useLabelCol) {
      hdrRow.push(
        emptyCell({
          border: { top: "none", right: "none", bottom: "thin", left: "none" },
          children: rowLabelTitle
            ? [
                makeText(rowLabelTitle, tableStyle, {
                  x_align: 0,
                  y_align: 1,
                  margin: { top: 0, right: 0, bottom: 0.5, left: 0 },
                  font_size: 5.4,
                  text_style: "bold",
                  text_color: th.muted,
                }),
              ]
            : [],
        }),
      );
    }
    for (const leaf of leaves) {
      const rot = leaf.label === "vertical" ? -90 : leaf.style.rotate;
      hdrRow.push(
        emptyCell({
          bg_color: leaf.style.bg_color,
          border: {
            top: "none",
            bottom: "thin",
            left: leaf.border.left,
            right: leaf.border.right,
          },
          children: leaf.name
            ? [
                makeText(leaf.name, leaf.style, {
                  x_align: leaf.style.x_align === 0 ? 0.5 : leaf.style.x_align,
                  y_align: 1,
                  margin: { top: 0.3, right: 0.3, bottom: 0.6, left: 0.3 },
                  font_size: leaf.style.font_size === 6 ? 5.4 : leaf.style.font_size,
                  text_color: leaf.toneColor ?? leaf.style.text_color,
                  rotate: rot,
                }),
              ]
            : [],
        }),
      );
    }
    gridCells.push(hdrRow);
  }

  // Emit body rows (merging Table -> Column -> Row -> Column.rows[rowKey] -> Row.cells[colKey])
  for (const nr of normRows) {
    rowTracks.push(nr.height);
    const rowCells: ResolvedCell[] = [];
    const rowBg = nr.cfg.bg_color
      ? (resolveColor(nr.cfg.bg_color, th, "row.bg_color") ?? null)
      : nr.shaded
        ? th.weekend_tint
        : null;
    const rowBorder = nr.cfg.border
      ? resolveBorderConfig(nr.cfg.border, "row.border", defaultCellBorder)
      : defaultCellBorder;

    if (useLabelCol) {
      const labelColor =
        resolveColor(nr.cfg.text_color, th, "row.text_color") ?? nr.toneColor ?? tableStyle.text_color;
      const lblChildren: ResolvedTextItem[] = [];
      if (nr.label) {
        lblChildren.push(
          makeText(nr.sublabel ? `${nr.label} ${nr.sublabel}` : nr.label, tableStyle, {
            x_align: nr.cfg.x_align ?? 0,
            y_align: nr.cfg.y_align ?? 0.5,
            margin: nr.cfg.margin ? resolveMarginConfig(nr.cfg.margin, "row.margin", side) : { top: 0, right: 0.4, bottom: 0, left: 0.4 },
            font_size: nr.cfg.font_size ?? 5.6,
            text_style: nr.cfg.text_style ?? "bold",
            text_color: labelColor,
          }),
        );
      }
      rowCells.push(
        emptyCell({
          bg_color: rowBg,
          border: {
            top: rowBorder.top,
            bottom: rowBorder.bottom,
            left: "none",
            right: "none",
          },
          children: lblChildren,
        }),
      );
    }

    for (const leaf of leaves) {
      // Single-column layout row: render the row's own CellConfig directly!
      if (isLayoutOnly && leaves.length === 1) {
        const cell = buildCellFromConfig(nr.cfg, tableStyle, rowBorder, ctx, side);
        if (cell.bg_color === null && rowBg !== null) cell.bg_color = rowBg;
        rowCells.push(cell);
        continue;
      }

      // Multi-column cell: merge Column -> Row -> Ergogen col.rows[rowKey] -> row.cells[colKey]
      const colOverride = leaf.rowOverrides[nr.key];
      const rowOverride = nr.cfg.cells?.[leaf.key];

      // Explicit column bg_color overrides automatic weekend shading; explicit row bg_color wins over both
      const explicitRowBg = nr.cfg.bg_color ? (resolveColor(nr.cfg.bg_color, th, "row.bg_color") ?? null) : null;
      const mergedBg = explicitRowBg ?? leaf.style.bg_color ?? (nr.shaded ? th.weekend_tint : null);

      const mergedStyle = mergeStyle(leaf.style, {
        x_align: nr.cfg.x_align,
        y_align: nr.cfg.y_align,
        margin: nr.cfg.margin ? resolveMarginConfig(nr.cfg.margin, "row.margin", side) : undefined,
        text_color: resolveColor(nr.cfg.text_color, th, "row.text_color"),
        text_style: nr.cfg.text_style,
        font_size: nr.cfg.font_size,
        bg_color: mergedBg,
        pattern: nr.cfg.pattern,
        spacing_mm: nr.cfg.spacing_mm,
      });

      const mergedBorder: ResolvedBorder = {
        top: nr.cfg.border ? rowBorder.top : leaf.border.top,
        bottom: nr.cfg.border ? rowBorder.bottom : leaf.border.bottom,
        left: leaf.border.left,
        right: leaf.border.right,
      };

      const combinedOverride: CellConfig = {
        ...(tbl.text !== undefined ? { text: tbl.text } : {}),
        ...(nr.cfg.text !== undefined ? { text: nr.cfg.text } : {}),
        ...(nr.cfg.texts !== undefined ? { texts: nr.cfg.texts } : {}),
        ...(colOverride ?? {}),
        ...(rowOverride ?? {}),
      };

      const cell = buildCellFromConfig(combinedOverride, mergedStyle, mergedBorder, ctx, side);
      rowCells.push(cell);
    }

    gridCells.push(rowCells);
  }

  return {
    kind: "table",
    width: parseDim(tbl.width, "table.width"),
    height: parseDim(tbl.height, "table.height"),
    x_align: tbl.x_align ?? 0.5,
    y_align: tbl.y_align ?? 0.5,
    margin: resolveMarginConfig(tbl.margin, "table.margin", side),
    bg_color: resolveColor(tbl.bg_color, th, "table.bg_color") ?? null,
    col_tracks: colTracks,
    row_tracks: rowTracks,
    cells: gridCells,
  };
}

function buildRootPageCell(
  cfg: CellConfig,
  ctx: BuildContext,
  side: "left" | "right",
): ResolvedCell {
  const pm = ctx.config.paper.margins_mm;
  const defaultPageMargin: ResolvedMargin = {
    top: pm.top,
    bottom: pm.bottom,
    left: side === "right" ? pm.inner : pm.outer,
    right: side === "right" ? pm.outer : pm.inner,
  };

  const pageMargin =
    cfg.margin !== undefined
      ? resolveMarginConfig(cfg.margin, "page.margin", side)
      : defaultPageMargin;

  // Root cell represents the physical sheet (paper.width_mm x paper.height_mm).
  // Its content sits inside a 1x1 wrapper table with `margin = pageMargin` (child-owned margin!).
  const innerCfg: CellConfig = { ...cfg, margin: undefined };
  const innerCell = buildCellFromConfig(innerCfg, defaultStyle(ctx.config), NO_BORDER, ctx, side);

  const rootTable: ResolvedTable = {
    kind: "table",
    width: { value: 100, unit: "pct" },
    height: { value: 100, unit: "pct" },
    x_align: 0.5,
    y_align: 0.5,
    margin: pageMargin,
    bg_color: null,
    col_tracks: [{ value: 1, unit: "fr" }],
    row_tracks: [{ value: 1, unit: "fr" }],
    cells: [[innerCell]],
  };

  return emptyCell({
    bg_color: ctx.config.theme.surface,
    children: [rootTable],
  });
}

// ---- Anchor Sanitization ----

function sanitizeCellLinks(cell: ResolvedCell, validAnchors: Set<string>): void {
  for (const ch of cell.children) {
    if (ch.kind === "text") {
      if (ch.link_anchor && !validAnchors.has(ch.link_anchor)) {
        ch.link_anchor = null;
      }
    } else {
      for (const row of ch.cells) {
        for (const sub of row) {
          sanitizeCellLinks(sub, validAnchors);
        }
      }
    }
  }
}

function makeUniqueAnchor(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  const unique = `${base}-${n}`;
  used.add(unique);
  return unique;
}

function hasYearlyOverview(cell: CellConfig | undefined): boolean {
  if (!cell) return false;
  if (cell.fill === "months") return true;
  if (cell.table?.fill === "months") return true;
  if (cell.children?.some((c) => "table" in c && c.table?.fill === "months")) return true;
  if (Array.isArray(cell.rows)) {
    return cell.rows.some((r) => typeof r === "object" && r !== null && hasYearlyOverview(r));
  }
  if (cell.rows && typeof cell.rows === "object") {
    return Object.values(cell.rows).some((r) => r !== null && hasYearlyOverview(r));
  }
  return false;
}

// ---- Public Entrypoint ----

export function buildJournalPlan(config: JournalConfig): JournalPlan {
  const startIso = config.calendar.start_date ?? `${config.calendar.year}-01-01`;
  const endIso = config.calendar.end_date ?? `${config.calendar.year}-12-31`;
  const startDt = parseIsoDate(startIso);
  const endDt = parseIsoDate(endIso);

  const eventMap = buildEventMap(config);
  const allWeeks = buildWeeksForRange(startDt, endDt, config, eventMap);
  const weeksByMonth = assignWeeksToMonths(allWeeks, startIso, endIso);

  const months: Array<{ year: number; month: number }> = [];
  let cursor = new Date(Date.UTC(startDt.getUTCFullYear(), startDt.getUTCMonth(), 1));
  const endMonthLimit = new Date(Date.UTC(endDt.getUTCFullYear(), endDt.getUTCMonth(), 1));
  while (cursor.getTime() <= endMonthLimit.getTime()) {
    months.push({ year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() + 1 });
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }

  const monthFirstWeekAnchor = new Map<string, string>();
  for (const m of months) {
    const key = monthKey(m.year, m.month);
    const mWeeks = weeksByMonth.get(key) ?? [];
    if (mWeeks.length > 0) {
      monthFirstWeekAnchor.set(key, `w-${mWeeks[0]!.start_iso}`);
    }
  }

  const baseCtx: BuildContext = {
    config,
    rangeStartIso: startIso,
    rangeEndIso: endIso,
    dateRangeLabel: formatDateRangeLabel(startIso, endIso, config),
    months,
    monthFirstWeekAnchor,
    eventMap,
  };

  const units: PlannedUnit[] = [];
  const usedAnchors = new Set<string>();
  let standaloneCounter = 0;

  const emitTemplate = (
    tpl: PageTemplateConfig,
    ctx: BuildContext,
    anchorBase: string,
    bookmarkLevel: number,
  ): void => {
    const count = tpl.count ?? 1;
    for (let i = 1; i <= count; i++) {
      const iterCtx: BuildContext = { ...ctx, pageIndex: i, pageTotal: count };
      const anchor = makeUniqueAnchor(count > 1 ? `${anchorBase}-${i}` : anchorBase, usedAnchors);
      const bookmark = tpl.name ? expandTokens(tpl.name, iterCtx) : "";

      if (tpl.page) {
        units.push({
          kind: "single",
          anchor,
          bookmark,
          bookmark_level: bookmarkLevel,
          page: buildRootPageCell(tpl.page, iterCtx, "right"),
        });
      } else {
        units.push({
          kind: "spread",
          anchor,
          bookmark,
          bookmark_level: bookmarkLevel,
          left: tpl.left ? buildRootPageCell(tpl.left, iterCtx, "left") : emptyCell(),
          right: tpl.right ? buildRootPageCell(tpl.right, iterCtx, "right") : emptyCell(),
        });
      }
    }
  };

  for (const entry of config.pages as PageEntryConfig[]) {
    if ("repeat" in entry && entry.repeat === "monthly") {
      for (const m of months) {
        const mKey = monthKey(m.year, m.month);
        const mWeeks = weeksByMonth.get(mKey) ?? [];
        const mCtx: BuildContext = { ...baseCtx, month: m };
        let claimedMonthAnchor = false;

        const subItems = entry.items ?? [entry];
        for (const sub of subItems) {
          if ("repeat" in sub && sub.repeat === "weekly") {
            for (const wk of mWeeks) {
              emitTemplate(sub, { ...mCtx, week: wk }, `w-${wk.start_iso}`, 2);
            }
          } else {
            const anchorBase = !claimedMonthAnchor ? monthAnchor(m.year, m.month) : `${monthAnchor(m.year, m.month)}-sub`;
            claimedMonthAnchor = true;
            emitTemplate(sub, mCtx, anchorBase, 1);
          }
        }
      }
    } else if ("repeat" in entry && entry.repeat === "weekly") {
      for (const wk of allWeeks) {
        const anchorDay = wk.days.find((d) => d.in_range) ?? wk.days[0]!;
        const wCtx: BuildContext = { ...baseCtx, month: { year: anchorDay.year, month: anchorDay.month }, week: wk };
        emitTemplate(entry, wCtx, `w-${wk.start_iso}`, 1);
      }
    } else {
      standaloneCounter++;
      const isOverview =
        hasYearlyOverview(entry.page) || hasYearlyOverview(entry.left) || hasYearlyOverview(entry.right);
      const anchorBase = isOverview ? "overview" : `page-${standaloneCounter}`;
      emitTemplate(entry, baseCtx, anchorBase, 1);
    }
  }

  const validAnchors = new Set(units.map((u) => u.anchor));
  for (const unit of units) {
    if (unit.page) sanitizeCellLinks(unit.page, validAnchors);
    if (unit.left) sanitizeCellLinks(unit.left, validAnchors);
    if (unit.right) sanitizeCellLinks(unit.right, validAnchors);
  }

  return {
    meta: {
      year: config.calendar.year,
      start_date: startIso,
      end_date: endIso,
      week_start: config.calendar.week_start,
      generated_at: new Date().toISOString(),
    },
    paper: config.paper,
    grid: config.grid,
    theme: config.theme,
    goodnotes: config.goodnotes,
    units,
  };
}
