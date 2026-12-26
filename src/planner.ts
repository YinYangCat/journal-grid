import {
  type CellChildConfig,
  type CellConfig,
  type FontStyle,
  type FontWeight,
  type GridStyle,
  type JournalConfig,
  type PageEntryConfig,
  type PageTemplateConfig,
  type PaperConfig,
  type ResolvedBorder,
  type ResolvedBorderEdge,
  type ResolvedMargin,
  type ShapeItemConfig,
  type ShapeKind,
  type TableColumnObjectConfig,
  type TableColumnsConfig,
  type TableConfig,
  type TableRowObjectConfig,
  type TableRowsConfig,
  type TextItemConfig,
  type TextStyle,
  type ThemeConfig,
  type WeekStart,
  NO_BORDER_EDGE,
  THIN_BORDER_EDGE,
  parseDim,
  parseLengthMm,
  parseMatrixSlice,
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
  font_weight: FontWeight;
  font_style: FontStyle;
  font_size: number;
  rotate: number;
  bg_color: string | null;
  dot_color: string | null;
  badge_slot: boolean;
  badge_colors: string[];
  link_anchor: string | null;
  opacity: number;
}

export interface ResolvedShapeItem {
  kind: "shape";
  shape: ShapeKind;
  width_mm: number;
  height_mm: number;
  fill_color: string | null;
  stroke_color: string | null;
  stroke_width_mm: number;
  radius_mm: number;
  x_align: number;
  y_align: number;
  margin: ResolvedMargin;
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
  children: Array<ResolvedTextItem | ResolvedShapeItem | ResolvedTable>;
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
  week_num: number; // 1..53 calendar-year week (resets every Jan 1 — works cleanly for multi-year journals)
  week_of_month: number; // 1..5 within the week's assigned month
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
  font_weight: FontWeight;
  font_style: FontStyle;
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
  day?: PlannedDay;
  pageIndex?: number;
  pageTotal?: number;
}

const ZERO_MARGIN: ResolvedMargin = { top: 0, right: 0, bottom: 0, left: 0 };
const NO_BORDER: ResolvedBorder = {
  top: { ...NO_BORDER_EDGE },
  right: { ...NO_BORDER_EDGE },
  bottom: { ...NO_BORDER_EDGE },
  left: { ...NO_BORDER_EDGE },
};

function expandTextStyle(
  textStyle: TextStyle | undefined,
  fontWeight: FontWeight | undefined,
  fontStyle: FontStyle | undefined,
): { font_weight?: FontWeight; font_style?: FontStyle } {
  const fromShorthandWeight: FontWeight | undefined =
    textStyle === "bold" || textStyle === "bold_italic"
      ? "bold"
      : textStyle === "normal" || textStyle === "italic"
        ? "regular"
        : undefined;
  const fromShorthandStyle: FontStyle | undefined =
    textStyle === "italic" || textStyle === "bold_italic"
      ? "italic"
      : textStyle === "normal" || textStyle === "bold"
        ? "normal"
        : undefined;
  return {
    font_weight: fontWeight ?? fromShorthandWeight,
    font_style: fontStyle ?? fromShorthandStyle,
  };
}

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
    const anchorDay = days.find((d) => d.in_range) ?? first;
    const jan1 = new Date(Date.UTC(anchorDay.year, 0, 1));
    const firstWeekStart = startOfWeek(jan1, config.calendar.week_start);
    const weekNum = Math.floor((cursor.getTime() - firstWeekStart.getTime()) / (7 * 86400000)) + 1;
    const rangeLabel =
      first.month === last.month
        ? `${first.month_short} ${first.day} – ${last.day}`
        : `${first.month_short} ${first.day} – ${last.month_short} ${last.day}`;

    weeks.push({
      iso_week: isoWeek,
      iso_year: isoYear,
      week_num: Math.max(1, weekNum),
      week_of_month: 1,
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
    wk.week_of_month = list.length + 1;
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
      case "week_num":
        return ctx.week ? String(ctx.week.week_num).padStart(2, "0") : "";
      case "week_of_month":
        return ctx.week ? String(ctx.week.week_of_month) : "";
      case "day":
        return ctx.day ? String(ctx.day.day) : "";
      case "weekday":
        return ctx.day ? ctx.day.day_short : "";
      case "weekday_upper":
        return ctx.day ? ctx.day.day_short.toUpperCase() : "";
      case "events":
        return ctx.day ? ctx.day.events.map((e) => e.label).join(" · ") : "";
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
    font_weight: "regular",
    font_style: "normal",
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
    font_weight: FontWeight;
    font_style: FontStyle;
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
    font_weight: patch.font_weight ?? base.font_weight,
    font_style: patch.font_style ?? base.font_style,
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
    font_weight: overrides.font_weight ?? style.font_weight,
    font_style: overrides.font_style ?? style.font_style,
    font_size: overrides.font_size ?? style.font_size,
    rotate: overrides.rotate ?? style.rotate,
    bg_color: overrides.bg_color ?? null,
    dot_color: overrides.dot_color ?? null,
    badge_slot: overrides.badge_slot ?? false,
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

// ---- Unified 2D Month Matrix Generator (replaces both mini_calendar & month_calendar) ----

function buildMonthMatrixTable(
  year: number,
  month: number,
  tbl: TableConfig,
  ctx: BuildContext,
  opts: {
    compactDefault?: boolean;
    highlightIsos?: Set<string>;
    overrideMargin?: ResolvedMargin;
  } = {},
): ResolvedTable {
  const { config, eventMap } = ctx;
  const th = config.theme;
  const compact = opts.compactDefault ?? false;
  const { rowStart, rowEnd, colStart, colEnd } = parseMatrixSlice(tbl.slice, "table.slice");
  const colCount = colEnd - colStart;

  const order = weekdayOrder(config.calendar.week_start);
  const chars = tbl.weekday_header?.chars ?? (compact ? 2 : 3);
  const headers = order.map((d) => (config.calendar.day_short_names[d] ?? "").slice(0, chars));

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
  while (dayCells.length < 42) dayCells.push(null);

  const base = defaultStyle(config);
  const rowTracks: TrackSpec[] = [];
  const rows: ResolvedCell[][] = [];

  // Optional title row ("Jan 2027" spanning all sliced columns, linked to month anchor)
  const titleCfg = tbl.title_row;
  if (titleCfg || compact) {
    const titleH = titleCfg?.height ? parseLengthMm(titleCfg.height, "title_row.height") : (compact ? 3.4 : 4.0);
    const titleFs = titleCfg?.font_size ?? (compact ? 5.8 : 7.0);
    const titleStr = `${config.calendar.month_short_names[month - 1]} ${year}`;
    const titleBorder = titleCfg?.border
      ? resolveBorderConfig(titleCfg.border, "title_row.border", NO_BORDER, th)
      : { top: { ...NO_BORDER_EDGE }, right: { ...NO_BORDER_EDGE }, bottom: { ...THIN_BORDER_EDGE }, left: { ...NO_BORDER_EDGE } };
    const tf = expandTextStyle(titleCfg?.text_style, titleCfg?.font_weight, titleCfg?.font_style);

    rowTracks.push({ value: titleH, unit: "mm" });
    rows.push([
      emptyCell({
        col_span: colCount,
        bg_color: resolveColor(titleCfg?.bg_color, th, "title_row.bg_color") ?? null,
        border: titleBorder,
        children: [
          makeText(titleStr, base, {
            x_align: titleCfg?.x_align ?? 0,
            y_align: titleCfg?.y_align ?? 0.5,
            font_size: titleFs,
            font_weight: tf.font_weight ?? "bold",
            font_style: tf.font_style ?? "normal",
            text_color: resolveColor(titleCfg?.text_color, th, "title_row.text_color") ?? th.ink,
            link_anchor: monthAnchor(year, month),
          }),
        ],
      }),
    ]);
  }

  // Weekday header row (Mon..Sun or Mo..Su)
  const whCfg = tbl.weekday_header;
  const whH = whCfg?.height ? parseLengthMm(whCfg.height, "weekday_header.height") : (compact ? 2.6 : 4.5);
  const whFs = whCfg?.font_size ?? (compact ? 4.3 : 6.0);
  const wf = expandTextStyle(whCfg?.text_style, whCfg?.font_weight, whCfg?.font_style);
  const whColor = resolveColor(whCfg?.text_color, th, "weekday_header.text_color") ?? th.muted;
  const whBorder = whCfg?.border ? resolveBorderConfig(whCfg.border, "weekday_header.border", NO_BORDER, th) : NO_BORDER;

  rowTracks.push({ value: whH, unit: "mm" });
  rows.push(
    Array.from({ length: colCount }, (_, i) =>
      emptyCell({
        border: whBorder,
        children: [
          makeText(headers[colStart + i] ?? "", base, {
            x_align: whCfg?.x_align ?? 0.5,
            y_align: whCfg?.y_align ?? 0.5,
            font_size: whFs,
            font_weight: wf.font_weight ?? (compact ? "regular" : "bold"),
            font_style: wf.font_style ?? "normal",
            text_color: whColor,
          }),
        ],
      }),
    ),
  );

  // Day matrix rows (sliced by rowStart..rowEnd × colStart..colEnd)
  const dc = tbl.day_cell;
  const defaultDayBorder: ResolvedBorder = dc?.border
    ? resolveBorderConfig(dc.border, "day_cell.border", NO_BORDER, th)
    : compact
      ? NO_BORDER
      : {
          top: { ...THIN_BORDER_EDGE },
          right: { ...THIN_BORDER_EDGE },
          bottom: { ...THIN_BORDER_EDGE },
          left: { ...THIN_BORDER_EDGE },
        };
  const shadeWeekends = dc?.shade_weekends ?? !compact;
  const highlightWeek = dc?.highlight_week ?? Boolean(opts.highlightIsos);

  // Default cell template when user didn't pass custom `day_cell.texts` / `text` / `children`
  const hasCustomDayContent =
    dc !== undefined &&
    (dc.text !== undefined || dc.texts !== undefined || dc.children !== undefined || dc.shape !== undefined);

  const defaultDayCfg: CellConfig = hasCustomDayContent
    ? dc!
    : compact
      ? {
          ...(dc ?? {}),
          texts: [
            {
              text: "{{day}}",
              badge: true,
              x_align: 0.5,
              y_align: 0.5,
              font_size: 4.9,
            },
          ],
        }
      : {
          ...(dc ?? {}),
          texts: [
            {
              text: "{{day}}",
              badge: true,
              x_align: 0,
              y_align: 0,
              margin: "0.7mm",
              font_size: 6.5,
              text_style: "bold",
            },
            {
              text: "{{events}}",
              x_align: 0,
              y_align: 0.45,
              margin: "0.7mm",
              font_size: 4.5,
            },
          ],
        };

  for (let w = rowStart; w < rowEnd; w++) {
    rowTracks.push({ value: 1, unit: "fr" });
    const row: ResolvedCell[] = [];
    for (let c = colStart; c < colEnd; c++) {
      const d = dayCells[w * 7 + c];
      if (!d) {
        row.push(emptyCell({ border: defaultDayBorder }));
        continue;
      }
      const inWeek = highlightWeek && (opts.highlightIsos?.has(d.iso) ?? false);
      const cellBg =
        inWeek && d.badge_colors.length === 0
          ? th.weekend_tint
          : shadeWeekends && d.is_weekend
            ? th.weekend_tint
            : null;
      const cellCtx: BuildContext = { ...ctx, day: d };
      const cellStyle = mergeStyle(base, {
        bg_color: cellBg,
        font_weight: inWeek || d.badge_colors.length > 0 ? "bold" : "regular",
      });
      const cell = buildCellFromConfig(defaultDayCfg, cellStyle, defaultDayBorder, cellCtx);
      row.push(cell);
    }
    rows.push(row);
  }

  return {
    kind: "table",
    width: parseDim(tbl.width, "table.width"),
    height: parseDim(tbl.height, "table.height"),
    x_align: tbl.x_align ?? 0.5,
    y_align: tbl.y_align ?? 0.5,
    margin: opts.overrideMargin ?? resolveMarginConfig(tbl.margin, "table.margin"),
    bg_color: resolveColor(tbl.bg_color, th, "table.bg_color") ?? null,
    col_tracks: Array.from({ length: colCount }, () => ({ value: 1, unit: "fr" as const })),
    row_tracks: rowTracks,
    cells: rows,
  };
}

function buildMonthsTable(tbl: TableConfig, ctx: BuildContext): ResolvedTable {
  const cols = typeof tbl.columns === "number" ? tbl.columns : 3;
  const rowCount = Math.max(1, Math.ceil(ctx.months.length / cols));
  const compact = cols >= 3;
  const gutterMm = compact ? 1.0 : 1.2;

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
      const mini = buildMonthMatrixTable(
        m.year,
        m.month,
        {
          slice: tbl.slice,
          title_row: tbl.title_row ?? { height: compact ? "3.2mm" : "3.6mm", font_size: compact ? 5.8 : 7.0, text_style: "bold" },
          weekday_header: tbl.weekday_header ?? { height: compact ? "2.5mm" : "2.7mm", font_size: compact ? 4.3 : 5.1, chars: 2 },
          day_cell: tbl.day_cell ?? {
            texts: [{ text: "{{day}}", badge: true, x_align: 0.5, y_align: 0.5, font_size: compact ? 4.9 : 5.8 }],
          },
        },
        ctx,
        {
          compactDefault: true,
          overrideMargin: {
            top: r === 0 ? 0 : gutterMm,
            bottom: r === rowCount - 1 ? 0 : gutterMm,
            left: c === 0 ? 0 : gutterMm,
            right: c === cols - 1 ? 0 : gutterMm,
          },
        },
      );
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

// ---- Recursive Column & General Table Builder ----

interface LeafCol {
  key: string;
  width: TrackSpec;
  border: ResolvedBorder;
  style: StyleCtx;
  content: CellConfig; // column-level default content (text, texts, shape, shapes, table, children)
  rowOverrides: Record<string, CellConfig>;
}

interface GroupColSpan {
  key: string;
  startIndex: number;
  span: number;
  border: ResolvedBorder;
  style: StyleCtx;
  rowOverrides: Record<string, CellConfig>;
}

interface NormColNode {
  key: string;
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
        cfg: { text_color: toneColor },
        children: [],
      };
    });
  }
  if (typeof raw === "number") {
    return Array.from({ length: raw }, (_, i) => ({
      key: String(i + 1),
      cfg: {},
      children: [],
    }));
  }
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) => {
      if (typeof entry === "string") {
        const key = expandTokens(entry, ctx) || String(idx + 1);
        return { key, cfg: {}, children: [] };
      }
      const key = expandTokens(entry.name ?? "", ctx) || String(idx + 1);
      return {
        key,
        cfg: entry,
        children: entry.columns ? normalizeColumnTree(entry.columns, ctx) : [],
      };
    });
  }
  // Ergogen-style map: { sleep: { width: 2, rows: { ... } }, ran: {} }
  return Object.entries(raw).map(([key, val]) => {
    const cfg: TableColumnObjectConfig = val ?? {};
    return {
      key,
      cfg,
      children: cfg.columns ? normalizeColumnTree(cfg.columns, ctx) : [],
    };
  });
}

function flattenColumns(
  nodes: NormColNode[],
  tableStyle: StyleCtx,
  defaultColBorder: ResolvedBorder,
  ctx: BuildContext,
): { leaves: LeafCol[]; groups: GroupColSpan[] } {
  const th = ctx.config.theme;
  const groups: GroupColSpan[] = [];
  const leaves: LeafCol[] = [];

  const applyColStyle = (parent: StyleCtx, cfg: TableColumnObjectConfig): StyleCtx => {
    const f = expandTextStyle(cfg.text_style, cfg.font_weight, cfg.font_style);
    return mergeStyle(parent, {
      x_align: cfg.x_align,
      y_align: cfg.y_align,
      margin: cfg.margin ? resolveMarginConfig(cfg.margin, "column.margin") : undefined,
      text_color: resolveColor(cfg.text_color, th, "column.text_color"),
      font_weight: f.font_weight,
      font_style: f.font_style,
      font_size: cfg.font_size,
      rotate: cfg.rotate,
      bg_color: cfg.bg_color !== undefined ? (resolveColor(cfg.bg_color, th, "column.bg_color") ?? null) : undefined,
      pattern: cfg.pattern,
      spacing_mm: cfg.spacing_mm,
    });
  };

  const walk = (
    node: NormColNode,
    parentStyle: StyleCtx,
    inheritLeft: ResolvedBorderEdge | undefined,
    inheritRight: ResolvedBorderEdge | undefined,
  ): number => {
    const style = applyColStyle(parentStyle, node.cfg);
    const ownBorder = node.cfg.border ? resolveBorderConfig(node.cfg.border, "column.border", undefined, th) : undefined;

    if (node.children.length === 0) {
      const b: ResolvedBorder = {
        top: ownBorder?.top ?? defaultColBorder.top,
        bottom: ownBorder?.bottom ?? defaultColBorder.bottom,
        left: ownBorder?.left ?? inheritLeft ?? defaultColBorder.left,
        right: ownBorder?.right ?? inheritRight ?? defaultColBorder.right,
      };
      const colContent: CellConfig = {};
      if (node.cfg.text !== undefined) colContent.text = node.cfg.text;
      if (node.cfg.texts !== undefined) colContent.texts = node.cfg.texts;
      if (node.cfg.shape !== undefined) colContent.shape = node.cfg.shape;
      if (node.cfg.shapes !== undefined) colContent.shapes = node.cfg.shapes;
      if (node.cfg.table !== undefined) colContent.table = node.cfg.table;
      if (node.cfg.children !== undefined) colContent.children = node.cfg.children;

      leaves.push({
        key: node.key,
        width: parseTrack(node.cfg.width, `column["${node.key}"].width`),
        border: b,
        style,
        content: colContent,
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
      span += walk(child, style, childLeft, childRight);
    });

    groups.push({
      key: node.key,
      startIndex: startIdx,
      span,
      border: {
        top: ownBorder?.top ?? { ...NO_BORDER_EDGE },
        bottom: ownBorder?.bottom ?? { ...NO_BORDER_EDGE },
        left: ownBorder?.left ?? inheritLeft ?? { ...NO_BORDER_EDGE },
        right: ownBorder?.right ?? inheritRight ?? { ...NO_BORDER_EDGE },
      },
      style,
      rowOverrides: node.cfg.rows ?? {},
    });
    return span;
  };

  for (const n of nodes) {
    walk(n, tableStyle, undefined, undefined);
  }
  return { leaves, groups };
}

interface NormRow {
  key: string;
  day: PlannedDay | null;
  dayLabel: string | null;
  height: TrackSpec;
  shaded: boolean;
  toneColor: string | null;
  cfg: TableRowObjectConfig;
}

function expandDaysOfMonthRows(baseCfg: TableRowObjectConfig, ctx: BuildContext): NormRow[] {
  const th = ctx.config.theme;
  const y = ctx.month!.year;
  const m = ctx.month!.month;
  const total = daysInMonth(y, m);
  const h = parseTrack(baseCfg.height, "rows.days_of_month.height");
  const out: NormRow[] = [];
  for (let d = 1; d <= total; d++) {
    const day = makePlannedDay(new Date(Date.UTC(y, m - 1, d)), ctx.config, ctx.rangeStartIso, ctx.rangeEndIso, ctx.eventMap);
    out.push({
      key: String(d),
      day,
      dayLabel: `${day.day} ${day.day_short}`,
      height: h,
      shaded: day.is_weekend || day.is_holiday,
      toneColor: day.is_holiday || day.is_sunday ? th.accent : day.is_saturday ? th.saturday_accent : th.ink,
      cfg: baseCfg,
    });
  }
  return out;
}

function expandDaysOfWeekRows(baseCfg: TableRowObjectConfig, ctx: BuildContext): NormRow[] {
  const th = ctx.config.theme;
  const h = parseTrack(baseCfg.height, "rows.days_of_week.height");
  return ctx.week!.days.map((day) => ({
    key: String(day.day),
    day,
    dayLabel: `${day.day} ${day.day_short}`,
    height: h,
    shaded: day.is_weekend,
    toneColor: reservedDayColor(day, th),
    cfg: baseCfg,
  }));
}

function normalizeRows(
  raw: TableRowsConfig | undefined,
  ctx: BuildContext,
): NormRow[] {
  if (raw === undefined) {
    return [{ key: "1", day: null, dayLabel: null, height: { value: 1, unit: "fr" }, shaded: false, toneColor: null, cfg: {} }];
  }
  if (raw === "days_of_month") {
    return expandDaysOfMonthRows({}, ctx);
  }
  if (raw === "days_of_week") {
    return expandDaysOfWeekRows({}, ctx);
  }
  if (typeof raw === "number") {
    return Array.from({ length: raw }, (_, i) => ({
      key: String(i + 1),
      day: null,
      dayLabel: null,
      height: { value: 1, unit: "fr" },
      shaded: false,
      toneColor: null,
      cfg: {},
    }));
  }
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) => {
      if (typeof entry === "string") {
        const key = expandTokens(entry, ctx) || String(idx + 1);
        return { key, day: null, dayLabel: null, height: { value: 1, unit: "fr" }, shaded: false, toneColor: null, cfg: { text: key } };
      }
      const key = entry.name ? expandTokens(entry.name, ctx) : String(idx + 1);
      return {
        key,
        day: null,
        dayLabel: null,
        height: parseTrack(entry.height, `rows[${idx}].height`),
        shaded: false,
        toneColor: null,
        cfg: entry,
      };
    });
  }
  // Map of rows: { group_header: { height: "5mm", ... }, col_header: { ... }, days_of_month: {} }
  const out: NormRow[] = [];
  for (const [key, val] of Object.entries(raw)) {
    const cfg: TableRowObjectConfig = val ?? {};
    if (key === "days_of_month") {
      out.push(...expandDaysOfMonthRows(cfg, ctx));
    } else if (key === "days_of_week") {
      out.push(...expandDaysOfWeekRows(cfg, ctx));
    } else {
      out.push({
        key,
        day: null,
        dayLabel: null,
        height: parseTrack(cfg.height, `rows["${key}"].height`),
        shaded: false,
        toneColor: null,
        cfg,
      });
    }
  }
  return out;
}

function buildShapeItem(
  raw: ShapeItemConfig,
  inherited: StyleCtx,
  ctx: BuildContext,
  side: "left" | "right" = "right",
): ResolvedShapeItem {
  const th = ctx.config.theme;
  const sizeMm = raw.size !== undefined ? parseLengthMm(raw.size, "shape.size") : 2.5;
  const widthMm = raw.width !== undefined ? parseLengthMm(raw.width, "shape.width") : sizeMm;
  const heightMm = raw.height !== undefined ? parseLengthMm(raw.height, "shape.height") : sizeMm;
  const fillColor =
    raw.fill === undefined || raw.fill === "none"
      ? null
      : (resolveColor(raw.fill, th, "shape.fill") ?? null);
  const strokeColor =
    raw.stroke === "none"
      ? null
      : raw.stroke !== undefined
        ? (resolveColor(raw.stroke, th, "shape.stroke") ?? th.rule_line)
        : fillColor === null
          ? th.rule_line
          : null;
  const strokeWidthMm =
    raw.stroke_width !== undefined
      ? parseLengthMm(raw.stroke_width, "shape.stroke_width")
      : (0.5 * 25.4) / 72;
  const radiusMm = raw.radius !== undefined ? parseLengthMm(raw.radius, "shape.radius") : 0;

  return {
    kind: "shape",
    shape: raw.kind,
    width_mm: widthMm,
    height_mm: heightMm,
    fill_color: fillColor,
    stroke_color: strokeColor,
    stroke_width_mm: strokeWidthMm,
    radius_mm: radiusMm,
    x_align: raw.x_align ?? inherited.x_align,
    y_align: raw.y_align ?? inherited.y_align,
    margin: raw.margin ? resolveMarginConfig(raw.margin, "shape.margin", side) : inherited.margin,
  };
}

function buildTextItems(
  raw: TextItemConfig,
  inherited: StyleCtx,
  ctx: BuildContext,
): ResolvedTextItem[] {
  const th = ctx.config.theme;
  const trimmed = raw.text.trim();

  const f = expandTextStyle(raw.text_style, raw.font_weight, raw.font_style);

  // Special case: "{{events}}" expands into individual pastel .ics event pills positioned at your x_align / y_align!
  if (trimmed === "{{events}}") {
    if (!ctx.day || ctx.day.events.length === 0) return [];
    const baseY = raw.y_align ?? inherited.y_align;
    const step = baseY > 0.6 ? -0.36 : 0.36;
    return ctx.day.events.slice(0, 2).map((ev, idx) => ({
      kind: "text" as const,
      text: ev.label,
      x_align: raw.x_align ?? inherited.x_align,
      y_align: Math.max(0, Math.min(1, baseY + idx * step)),
      margin: raw.margin ? resolveMarginConfig(raw.margin, "text.margin") : inherited.margin,
      text_color: resolveColor(raw.text_color, th, "text.text_color") ?? th.ink,
      font_weight: f.font_weight ?? inherited.font_weight,
      font_style: f.font_style ?? inherited.font_style,
      font_size: raw.font_size ?? inherited.font_size,
      rotate: raw.rotate ?? inherited.rotate,
      bg_color: resolveColor(raw.bg_color, th, "text.bg_color") ?? ev.bg_color ?? th.weekend_tint,
      dot_color: null,
      badge_slot: false,
      badge_colors: [],
      link_anchor: resolveLinkTarget(raw.link_to, ctx),
      opacity: raw.opacity ?? 1,
    }));
  }

  const expanded = expandTokens(raw.text, ctx);
  // If the template used day tokens (e.g. "{{day}}") on a non-day row (like group_header), omit empty output!
  if (expanded.trim() === "" && /\{\{(day|weekday|weekday_upper|events)\}\}/.test(raw.text)) {
    return [];
  }

  const hasDayToken = /\{\{(day|weekday|weekday_upper)\}\}/.test(raw.text);
  const autoDayColor =
    hasDayToken && ctx.day && raw.text_color === undefined
      ? raw.text.includes("{{day}}")
        ? reservedDayColor(ctx.day, th)
        : ctx.day.is_weekend
          ? reservedDayColor(ctx.day, th)
          : th.muted
      : undefined;
  const autoOpacity =
    raw.opacity !== undefined
      ? raw.opacity
      : hasDayToken && ctx.day && !ctx.day.in_range
        ? 0.45
        : 1;

  return [
    {
      kind: "text",
      text: expanded,
      x_align: raw.x_align ?? inherited.x_align,
      y_align: raw.y_align ?? inherited.y_align,
      margin: raw.margin ? resolveMarginConfig(raw.margin, "text.margin") : inherited.margin,
      text_color: resolveColor(raw.text_color, th, "text.text_color") ?? autoDayColor ?? inherited.text_color,
      font_weight: f.font_weight ?? inherited.font_weight,
      font_style: f.font_style ?? inherited.font_style,
      font_size: raw.font_size ?? inherited.font_size,
      rotate: raw.rotate ?? inherited.rotate,
      bg_color: resolveColor(raw.bg_color, th, "text.bg_color") ?? null,
      dot_color: resolveColor(raw.dot_color, th, "text.dot_color") ?? null,
      badge_slot: Boolean(raw.badge),
      badge_colors: raw.badge && ctx.day ? ctx.day.badge_colors : [],
      link_anchor: resolveLinkTarget(raw.link_to, ctx),
      opacity: autoOpacity,
    },
  ];
}

function buildCellFromConfig(
  cfg: CellConfig,
  inherited: StyleCtx,
  defaultBorder: ResolvedBorder,
  ctx: BuildContext,
  side: "left" | "right" = "right",
): ResolvedCell {
  const th = ctx.config.theme;
  const cf = expandTextStyle(cfg.text_style, cfg.font_weight, cfg.font_style);
  const style = mergeStyle(inherited, {
    x_align: cfg.x_align,
    y_align: cfg.y_align,
    margin: cfg.margin !== undefined ? resolveMarginConfig(cfg.margin, "cell.margin", side) : undefined,
    text_color: resolveColor(cfg.text_color, th, "cell.text_color"),
    font_weight: cf.font_weight,
    font_style: cf.font_style,
    font_size: cfg.font_size,
    rotate: cfg.rotate,
    bg_color: cfg.bg_color !== undefined ? (resolveColor(cfg.bg_color, th, "cell.bg_color") ?? null) : undefined,
    pattern: cfg.pattern !== undefined ? cfg.pattern : undefined,
    spacing_mm: cfg.spacing_mm,
  });

  const border = cfg.border
    ? resolveBorderConfig(cfg.border, "cell.border", defaultBorder, th)
    : { ...defaultBorder };

  const children: Array<ResolvedTextItem | ResolvedShapeItem | ResolvedTable> = [];

  if (cfg.text !== undefined) {
    children.push(...buildTextItems({ text: cfg.text }, style, ctx));
  }
  if (cfg.texts) {
    for (const t of cfg.texts) {
      children.push(...buildTextItems(t, style, ctx));
    }
  }
  if (cfg.shape) {
    children.push(buildShapeItem(cfg.shape, style, ctx, side));
  }
  if (cfg.shapes) {
    for (const s of cfg.shapes) {
      children.push(buildShapeItem(s, style, ctx, side));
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
          slice: cfg.slice,
          title_row: cfg.title_row,
          weekday_header: cfg.weekday_header,
          day_cell: cfg.day_cell,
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
      } else if ("shape" in ch && ch.shape !== undefined) {
        children.push(buildShapeItem(ch.shape, style, ctx, side));
      } else {
        children.push(...buildTextItems(ch as TextItemConfig, style, ctx));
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
  if (tbl.fill === "month_matrix") {
    const wk = ctx.week;
    const mid = wk?.days[3];
    const m = ctx.month ?? (mid ? { year: mid.year, month: mid.month } : { year: ctx.config.calendar.year, month: 1 });
    const hl = wk ? new Set(wk.days.map((d) => d.iso)) : undefined;
    const isMini = tbl.title_row !== undefined || tbl.day_cell?.highlight_week === true;
    return buildMonthMatrixTable(m.year, m.month, tbl, ctx, {
      compactDefault: isMini,
      highlightIsos: hl,
    });
  }

  const tf = expandTextStyle(tbl.text_style, tbl.font_weight, tbl.font_style);
  // A table's own `margin` positions the table inside its parent cell; never leak parent `margin` into inner cells!
  const tableStyle = mergeStyle(inherited, {
    x_align: tbl.x_align,
    y_align: tbl.y_align,
    margin: { ...ZERO_MARGIN },
    text_color: resolveColor(tbl.text_color, th, "table.text_color"),
    font_weight: tf.font_weight,
    font_style: tf.font_style,
    font_size: tbl.font_size,
    rotate: tbl.rotate,
    bg_color: tbl.bg_color !== undefined ? (resolveColor(tbl.bg_color, th, "table.bg_color") ?? null) : null,
    pattern: tbl.pattern ?? null,
    spacing_mm: tbl.spacing_mm,
  });

  const isLayoutOnly = tbl.columns === undefined;
  const colNodes = normalizeColumnTree(tbl.columns ?? 1, ctx);
  const defaultCellBorder: ResolvedBorder = tbl.border
    ? resolveBorderConfig(tbl.border, "table.border", undefined, th)
    : isLayoutOnly
      ? { ...NO_BORDER }
      : {
          top: { ...NO_BORDER_EDGE },
          right: { ...NO_BORDER_EDGE },
          bottom: { ...THIN_BORDER_EDGE },
          left: { ...THIN_BORDER_EDGE },
        };

  const { leaves, groups } = flattenColumns(colNodes, tableStyle, defaultCellBorder, ctx);
  const normRows = normalizeRows(tbl.rows, ctx);

  const colTracks: TrackSpec[] = leaves.map((l) => l.width);
  const rowTracks: TrackSpec[] = [];
  const gridCells: ResolvedCell[][] = [];

  // Every row in `rows:` renders uniformly — zero auto-generated header rows!
  for (const nr of normRows) {
    rowTracks.push(nr.height);
    const rowCells: ResolvedCell[] = [];
    const rowBorder = nr.cfg.border
      ? resolveBorderConfig(nr.cfg.border, "row.border", defaultCellBorder, th)
      : defaultCellBorder;
    const explicitRowBg = nr.cfg.bg_color ? (resolveColor(nr.cfg.bg_color, th, "row.bg_color") ?? null) : null;
    const rf = expandTextStyle(nr.cfg.text_style, nr.cfg.font_weight, nr.cfg.font_style);

    let c = 0;
    while (c < leaves.length) {
      // Check if an ancestor group column starting at `c` defines an override for this row (e.g. group_header)
      const matchingGroup = groups.find(
        (g) => g.startIndex === c && g.rowOverrides[nr.key] !== undefined,
      );
      if (matchingGroup) {
        const gOverride = matchingGroup.rowOverrides[nr.key]!;
        const mergedBg = explicitRowBg ?? matchingGroup.style.bg_color ?? (nr.shaded ? th.weekend_tint : null);
        const mergedStyle = mergeStyle(matchingGroup.style, {
          x_align: nr.cfg.x_align,
          y_align: nr.cfg.y_align,
          margin: nr.cfg.margin ? resolveMarginConfig(nr.cfg.margin, "row.margin", side) : undefined,
          text_color: resolveColor(nr.cfg.text_color, th, "row.text_color"),
          font_weight: rf.font_weight,
          font_style: rf.font_style,
          font_size: nr.cfg.font_size,
          rotate: nr.cfg.rotate,
          bg_color: mergedBg,
          pattern: nr.cfg.pattern,
          spacing_mm: nr.cfg.spacing_mm,
        });
        const mergedBorder: ResolvedBorder = {
          top: nr.cfg.border ? rowBorder.top : matchingGroup.border.top,
          bottom: nr.cfg.border ? rowBorder.bottom : matchingGroup.border.bottom,
          left: matchingGroup.border.left,
          right: matchingGroup.border.right,
        };
        const cell = buildCellFromConfig(gOverride, mergedStyle, mergedBorder, ctx, side);
        cell.col_span = matchingGroup.span;
        rowCells.push(cell);
        c += matchingGroup.span;
        continue;
      }

      const leaf = leaves[c]!;

      // Single-column layout row: render the row's own CellConfig directly
      if (isLayoutOnly && leaves.length === 1) {
        const cell = buildCellFromConfig(nr.cfg, tableStyle, rowBorder, ctx, side);
        if (cell.bg_color === null && explicitRowBg !== null) cell.bg_color = explicitRowBg;
        else if (cell.bg_color === null && nr.shaded) cell.bg_color = th.weekend_tint;
        rowCells.push(cell);
        c++;
        continue;
      }

      // Multi-column cell: Table -> Column -> Row -> Ergogen col.rows[rowKey] -> row.cells[colKey]
      const colOverride = leaf.rowOverrides[nr.key];
      const rowOverride = nr.cfg.cells?.[leaf.key];
      const mergedBg = explicitRowBg ?? leaf.style.bg_color ?? (nr.shaded ? th.weekend_tint : null);

      const mergedStyle = mergeStyle(leaf.style, {
        x_align: nr.cfg.x_align,
        y_align: nr.cfg.y_align,
        margin: nr.cfg.margin ? resolveMarginConfig(nr.cfg.margin, "row.margin", side) : undefined,
        text_color: resolveColor(nr.cfg.text_color, th, "row.text_color"),
        font_weight: rf.font_weight,
        font_style: rf.font_style,
        font_size: nr.cfg.font_size,
        rotate: nr.cfg.rotate,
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

      const cellCtx: BuildContext = nr.day ? { ...ctx, day: nr.day } : ctx;

      const combinedOverride: CellConfig = {
        ...(tbl.text !== undefined ? { text: tbl.text } : {}),
        ...(tbl.shape !== undefined ? { shape: tbl.shape } : {}),
        ...leaf.content,
        ...(nr.cfg.text !== undefined ? { text: nr.cfg.text } : {}),
        ...(nr.cfg.texts !== undefined ? { texts: nr.cfg.texts } : {}),
        ...(nr.cfg.shape !== undefined ? { shape: nr.cfg.shape } : {}),
        ...(nr.cfg.shapes !== undefined ? { shapes: nr.cfg.shapes } : {}),
        ...(colOverride ?? {}),
        ...(rowOverride ?? {}),
      };

      const cell = buildCellFromConfig(combinedOverride, mergedStyle, mergedBorder, cellCtx, side);
      rowCells.push(cell);
      c++;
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
    } else if (ch.kind === "table") {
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
