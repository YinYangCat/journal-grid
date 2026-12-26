import {
  type BorderStyle,
  type ContainerNodeConfig,
  type GridStyle,
  type JournalConfig,
  type LayoutNodeConfig,
  type LeafBlockConfig,
  type MonthlyLoopEntryConfig,
  normalizeBorderConfig,
  type PageTemplateConfig,
  type ParsedSize,
  parseGapMm,
  parseSize,
  type TableColumnEntryConfig,
  type TableColumnsConfig,
  type TableLabelOrientation,
  type TableRowsConfig,
  type TextAlign,
  type TextStyle,
  type WeekStart,
} from "./schema.js";

export interface PlannedEvent {
  label: string;
  color: string | null;
  bg_color: string | null;
  text_color: string | null;
}

export interface DayBadge {
  bg_color: string;
  text_color: string;
}

export interface PlannedDay {
  iso: string;
  year: number;
  month: number;
  day: number;
  weekday: number; // 0=Sun..6=Sat
  day_short: string;
  month_short: string;
  is_weekend: boolean;
  is_saturday: boolean;
  is_sunday: boolean;
  is_holiday: boolean;
  event_color: string | null;
  badges: DayBadge[];
  events: PlannedEvent[];
  in_range: boolean;
}

export interface MiniCalendarCell {
  day: number | null;
  iso: string | null;
  is_weekend: boolean;
  is_saturday: boolean;
  is_sunday: boolean;
  is_holiday: boolean;
  event_color: string | null;
  badges: DayBadge[];
  events: PlannedEvent[];
  in_current_week?: boolean;
}

export interface MiniCalendarMonth {
  year: number;
  month: number;
  label: string;
  short_label: string;
  target_anchor: string | null;
  weekday_headers: string[];
  weeks: MiniCalendarCell[][];
}

export interface ResolvedTableRow {
  label: string;
  sublabel: string;
  height: number;
  tone: "normal" | "saturday" | "sunday";
  shaded: boolean;
  bg_color: string | null;
  border_top: BorderStyle | null;
  border_bottom: BorderStyle | null;
  text_align: TextAlign;
  text_color: string | null;
  text_style: TextStyle;
}

export interface ResolvedTableColumn {
  name: string;
  width: number;
  label: TableLabelOrientation;
  tone: "normal" | "saturday" | "sunday";
  bg_color: string | null;
  border_left: BorderStyle;
  border_right: BorderStyle;
  text_align: TextAlign;
  text_color: string | null;
  text_style: TextStyle;
}

export interface ResolvedTableGroup {
  name: string;
  start_index: number;
  span: number;
  bg_color: string | null;
  border_left: BorderStyle | null;
  border_right: BorderStyle | null;
  text_align: TextAlign;
  text_color: string | null;
  text_style: TextStyle;
}
export interface PlannedWeek {
  id: string;
  iso_week: number;
  owner_year: number;
  owner_month: number;
  start_iso: string;
  end_iso: string;
  header_range: string;
  days: PlannedDay[];
}

export type ResolvedNode =
  | {
      kind: "container";
      axis: "row" | "col";
      size: ParsedSize;
      gap_mm: number;
      items: ResolvedNode[];
    }
  | {
      kind: "cover";
      size: ParsedSize;
      title: string;
      subtitle: string;
      year_label: string;
      date_range_label: string;
      show_meta: boolean;
    }
  | {
      kind: "header";
      size: ParsedSize;
      title: string;
      right: string;
      badge: string;
      title_anchor: string | null;
      overview_anchor: string | null;
      next_anchor: string | null;
      next_label: string;
    }
  | {
      kind: "yearly_overview";
      size: ParsedSize;
      columns: number;
      months: MiniCalendarMonth[];
      legend: Array<{ name: string; bg_color: string; text_color: string }>;
    }
  | {
      kind: "month_grid";
      size: ParsedSize;
      calendar: MiniCalendarMonth;
      half: "left" | "right" | "full";
    }
  | {
      kind: "table";
      size: ParsedSize;
      row_label: string;
      row_label_width_mm: number;
      header_height_mm: number | null;
      rows: ResolvedTableRow[];
      columns: ResolvedTableColumn[];
      header_levels: ResolvedTableGroup[][];
    }
  | {
      kind: "week_days";
      size: ParsedSize;
      days: PlannedDay[];
    }
  | {
      kind: "mini_calendar";
      size: ParsedSize;
      calendar: MiniCalendarMonth;
    }
  | {
      kind: "checklist";
      size: ParsedSize;
      title: string;
      rows: number;
    }
  | {
      kind: "grid";
      size: ParsedSize;
      title: string;
      style: GridStyle;
      spacing_mm: number;
      border: boolean;
    };

export interface PlannedUnit {
  kind: "single" | "spread";
  anchor: string;
  bookmark: string;
  bookmark_level: number;
  side: "left" | "right";
  page?: ResolvedNode[];
  left?: ResolvedNode[];
  right?: ResolvedNode[];
}

export interface JournalPlan {
  meta: {
    year: number;
    start_date: string;
    end_date: string;
    week_start: WeekStart;
  };
  paper: JournalConfig["paper"];
  grid: JournalConfig["grid"];
  theme: JournalConfig["theme"];
  goodnotes: JournalConfig["goodnotes"];
  units: PlannedUnit[];
}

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
  return new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + days));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getIsoWeek(dt: Date): { week: number; year: number } {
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
    list.push({
      label: ev.label,
      color: bg,
      bg_color: bg,
      text_color: ev.text_color ?? null,
    });
    map.set(ev.date, list);
  }
  return map;
}

function collectBadges(events: PlannedEvent[], defaultBg: string): DayBadge[] {
  const seen = new Set<string>();
  const out: DayBadge[] = [];
  for (const ev of events) {
    const bg = ev.bg_color ?? defaultBg;
    if (seen.has(bg)) continue;
    seen.add(bg);
    out.push({ bg_color: bg, text_color: ev.text_color ?? "#FFFFFF" });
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
  const badges = collectBadges(events, config.theme.accent);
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
    event_color: badges[0]?.bg_color ?? null,
    badges,
    events,
    in_range: iso >= rangeStartIso && iso <= rangeEndIso,
  };
}

export function buildMiniCalendar(
  year: number,
  month: number,
  config: JournalConfig,
  highlightIsos?: Set<string>,
  eventMap: Map<string, PlannedEvent[]> = buildEventMap(config),
): MiniCalendarMonth {
  const order = weekdayOrder(config.calendar.week_start);
  const headers = order.map((d) => (config.calendar.day_short_names[d] ?? "").slice(0, 2));
  const totalDays = daysInMonth(year, month);
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadingBlanks = order.indexOf(firstDow);

  const cells: MiniCalendarCell[] = [];
  for (let i = 0; i < leadingBlanks; i++) {
    cells.push({
      day: null,
      iso: null,
      is_weekend: false,
      is_saturday: false,
      is_sunday: false,
      is_holiday: false,
      event_color: null,
      badges: [],
      events: [],
    });
  }

  for (let day = 1; day <= totalDays; day++) {
    const dt = new Date(Date.UTC(year, month - 1, day));
    const dow = dt.getUTCDay();
    const iso = formatIsoDate(dt);
    const events = eventMap.get(iso) ?? [];
    const badges = collectBadges(events, config.theme.accent);
    cells.push({
      day,
      iso,
      is_weekend: config.calendar.weekend_days.includes(dow),
      is_saturday: dow === 6,
      is_sunday: dow === 0,
      is_holiday: events.length > 0,
      event_color: badges[0]?.bg_color ?? null,
      badges,
      events,
      ...(highlightIsos ? { in_current_week: highlightIsos.has(iso) } : {}),
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({
      day: null,
      iso: null,
      is_weekend: false,
      is_saturday: false,
      is_sunday: false,
      is_holiday: false,
      event_color: null,
      badges: [],
      events: [],
    });
  }

  const weeks: MiniCalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return {
    year,
    month,
    label: config.calendar.month_names[month - 1] ?? "",
    short_label: config.calendar.month_short_names[month - 1] ?? "",
    target_anchor: monthAnchor(year, month),
    weekday_headers: headers,
    weeks,
  };
}

export function listMonthsInRange(startIso: string, endIso: string): Array<{ year: number; month: number }> {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  const months: Array<{ year: number; month: number }> = [];
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth() + 1;
  const endY = end.getUTCFullYear();
  const endM = end.getUTCMonth() + 1;

  while (y < endY || (y === endY && m <= endM)) {
    months.push({ year: y, month: m });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return months;
}

export function buildWeeksForRange(
  config: JournalConfig,
  months: Array<{ year: number; month: number }>,
  eventMap: Map<string, PlannedEvent[]> = buildEventMap(config),
): { byMonth: Map<string, PlannedWeek[]>; allWeeks: PlannedWeek[] } {
  const startIso = config.calendar.start_date!;
  const endIso = config.calendar.end_date!;
  const firstWeekStart = startOfWeek(parseIsoDate(startIso), config.calendar.week_start);
  const lastDate = parseIsoDate(endIso);

  const monthKeys = new Set(months.map((m) => monthKey(m.year, m.month)));
  const firstMonth = months[0]!;
  const lastMonth = months[months.length - 1]!;

  const byMonth = new Map<string, PlannedWeek[]>();
  for (const m of months) {
    byMonth.set(monthKey(m.year, m.month), []);
  }
  const allWeeks: PlannedWeek[] = [];

  for (let cursor = firstWeekStart; cursor <= lastDate; cursor = addDays(cursor, 7)) {
    const days: PlannedDay[] = [];
    for (let i = 0; i < 7; i++) {
      days.push(makePlannedDay(addDays(cursor, i), config, startIso, endIso, eventMap));
    }

    const midpoint = days[3]!;
    let ownerYear = midpoint.year;
    let ownerMonth = midpoint.month;
    let key = monthKey(ownerYear, ownerMonth);
    if (!monthKeys.has(key)) {
      if (midpoint.iso < startIso) {
        ownerYear = firstMonth.year;
        ownerMonth = firstMonth.month;
      } else {
        ownerYear = lastMonth.year;
        ownerMonth = lastMonth.month;
      }
      key = monthKey(ownerYear, ownerMonth);
    }

    const firstDay = days[0]!;
    const lastDay = days[6]!;
    const { week: isoWeek } = getIsoWeek(addDays(cursor, 3));
    const headerRange =
      firstDay.month === lastDay.month
        ? `${firstDay.month_short} ${firstDay.day} – ${lastDay.day}`
        : `${firstDay.month_short} ${firstDay.day} – ${lastDay.month_short} ${lastDay.day}`;

    const plannedWeek: PlannedWeek = {
      id: `w-${firstDay.iso}`,
      iso_week: isoWeek,
      owner_year: ownerYear,
      owner_month: ownerMonth,
      start_iso: firstDay.iso,
      end_iso: lastDay.iso,
      header_range: headerRange,
      days,
    };

    byMonth.get(key)!.push(plannedWeek);
    allWeeks.push(plannedWeek);
  }

  return { byMonth, allWeeks };
}

interface ExpandContext {
  config: JournalConfig;
  months: Array<{ year: number; month: number }>;
  eventMap: Map<string, PlannedEvent[]>;
  overviewAnchor: string;
  month?: { year: number; month: number; firstWeekAnchor: string | null };
  week?: PlannedWeek;
  pageIndex: number;
  pageTotal: number;
}

function interpolate(template: string | undefined, ctx: ExpandContext): string {
  if (!template) return "";
  const startIso = ctx.config.calendar.start_date!;
  const endIso = ctx.config.calendar.end_date!;
  const year = ctx.month?.year ?? ctx.week?.owner_year ?? ctx.config.calendar.year;
  const monthIdx = (ctx.month?.month ?? ctx.week?.owner_month ?? 1) - 1;
  const vars: Record<string, string> = {
    year: String(year),
    date_range: `${startIso} to ${endIso}`,
    page_index: String(ctx.pageIndex),
    page_total: String(ctx.pageTotal),
    month_name: ctx.config.calendar.month_names[monthIdx] ?? "",
    month_short: ctx.config.calendar.month_short_names[monthIdx] ?? "",
    week_range: ctx.week?.header_range ?? "",
    iso_week: ctx.week ? String(ctx.week.iso_week).padStart(2, "0") : "",
  };
  return template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k: string) => vars[k] ?? "");
}

function isContainer(node: LayoutNodeConfig): node is ContainerNodeConfig {
  return "row" in node || "col" in node;
}

function resolveNode(node: LayoutNodeConfig, ctx: ExpandContext): ResolvedNode {
  if (isContainer(node)) {
    const axis = node.row ? "row" : "col";
    return {
      kind: "container",
      axis,
      size: parseSize(node.size ?? "1fr", "size"),
      gap_mm: parseGapMm(node.gap, "gap"),
      items: node.items.map((child) => resolveNode(child, ctx)),
    };
  }

  const b = node as LeafBlockConfig;
  const size = parseSize(b.size ?? (b.block === "header" ? "7.5mm" : "1fr"), "size");
  const startIso = ctx.config.calendar.start_date!;
  const endIso = ctx.config.calendar.end_date!;

  switch (b.block) {
    case "cover": {
      const sy = parseIsoDate(startIso).getUTCFullYear();
      const ey = parseIsoDate(endIso).getUTCFullYear();
      return {
        kind: "cover",
        size,
        title: interpolate(b.title ?? "Weekly Journal", ctx),
        subtitle: interpolate(b.subtitle ?? "", ctx),
        year_label: b.show_year === false ? "" : sy === ey ? String(sy) : `${sy}–${ey}`,
        date_range_label: `${startIso} to ${endIso}`,
        show_meta: b.show_meta ?? false,
      };
    }
    case "header": {
      const mAnchor = ctx.month ? monthAnchor(ctx.month.year, ctx.month.month) : null;
      return {
        kind: "header",
        size,
        title: interpolate(b.title ?? "", ctx),
        right: interpolate(b.right ?? "", ctx),
        badge: interpolate(b.badge ?? "", ctx),
        title_anchor: b.link_to === "month" ? mAnchor : null,
        overview_anchor: b.link_to === "overview" ? ctx.overviewAnchor : null,
        next_anchor:
          b.next_link === "weeks" || b.link_to === "weeks"
            ? (ctx.month?.firstWeekAnchor ?? null)
            : null,
        next_label: "Weeks →",
      };
    }
    case "yearly_overview": {
      return {
        kind: "yearly_overview",
        size,
        columns: typeof b.columns === "number" ? b.columns : 3,
        months: ctx.months.map(({ year, month }) =>
          buildMiniCalendar(year, month, ctx.config, undefined, ctx.eventMap),
        ),
        legend: ctx.config.calendar.calendars,
      };
    }
    case "month_grid": {
      const y = ctx.month!.year;
      const m = ctx.month!.month;
      return {
        kind: "month_grid",
        size,
        calendar: buildMiniCalendar(y, m, ctx.config, undefined, ctx.eventMap),
        half: b.half ?? "full",
      };
    }
    case "table": {
      const rowsSpec = b.rows as TableRowsConfig;
      const colsSpec = b.columns as TableColumnsConfig;

      const resolvedRows: ResolvedTableRow[] = [];
      let defaultRowLabel = "";
      let defaultRowLabelWidth = 0;

      if (rowsSpec === "days_of_month") {
        const y = ctx.month!.year;
        const m = ctx.month!.month;
        const total = daysInMonth(y, m);
        defaultRowLabel = "DAY";
        defaultRowLabelWidth = 11;
        for (let d = 1; d <= total; d++) {
          const day = makePlannedDay(
            new Date(Date.UTC(y, m - 1, d)),
            ctx.config,
            startIso,
            endIso,
            ctx.eventMap,
          );
          resolvedRows.push({
            label: String(day.day),
            sublabel: day.day_short.slice(0, 2),
            height: 1,
            tone:
              day.is_holiday || day.is_sunday
                ? "sunday"
                : day.is_saturday
                  ? "saturday"
                  : "normal",
            shaded: day.is_weekend || day.is_holiday,
            bg_color: null,
            border_top: null,
            border_bottom: null,
            text_align: "left",
            text_color: null,
            text_style: "normal",
          });
        }
      } else if (rowsSpec === "days_of_week") {
        defaultRowLabel = "DAY";
        defaultRowLabelWidth = 11;
        for (const day of ctx.week!.days) {
          resolvedRows.push({
            label: String(day.day),
            sublabel: day.day_short.slice(0, 2),
            height: 1,
            tone:
              day.is_holiday || day.is_sunday
                ? "sunday"
                : day.is_saturday
                  ? "saturday"
                  : "normal",
            shaded: day.is_weekend || day.is_holiday,
            bg_color: null,
            border_top: null,
            border_bottom: null,
            text_align: "left",
            text_color: null,
            text_style: "normal",
          });
        }
      } else if (typeof rowsSpec === "number") {
        const count = Math.max(1, Math.floor(rowsSpec));
        for (let i = 0; i < count; i++) {
          resolvedRows.push({
            label: "",
            sublabel: "",
            height: 1,
            tone: "normal",
            shaded: false,
            bg_color: null,
            border_top: null,
            border_bottom: null,
            text_align: "left",
            text_color: null,
            text_style: "normal",
          });
        }
      } else {
        defaultRowLabel = "ITEM";
        defaultRowLabelWidth = 22;
        for (const rowEntry of rowsSpec) {
          if (typeof rowEntry === "string") {
            resolvedRows.push({
              label: rowEntry,
              sublabel: "",
              height: 1,
              tone: "normal",
              shaded: false,
              bg_color: null,
              border_top: null,
              border_bottom: null,
              text_align: "left",
              text_color: null,
              text_style: "normal",
            });
          } else {
            const bdr = normalizeBorderConfig(rowEntry.border, "row.border");
            resolvedRows.push({
              label: rowEntry.name,
              sublabel: "",
              height: rowEntry.height ?? 1,
              tone: "normal",
              shaded: false,
              bg_color: rowEntry.bg_color ?? null,
              border_top: bdr.top,
              border_bottom: bdr.bottom,
              text_align: rowEntry.text_align ?? "left",
              text_color: rowEntry.text_color ?? null,
              text_style: rowEntry.text_style ?? "normal",
            });
          }
        }
      }

      const resolvedCols: ResolvedTableColumn[] = [];
      const rawGroups: Array<{
        level: number;
        name: string;
        start_index: number;
        span: number;
        bg_color: string | null;
        border_left: BorderStyle | null;
        border_right: BorderStyle | null;
        text_align: TextAlign;
        text_color: string | null;
        text_style: TextStyle;
      }> = [];

      if (colsSpec === "days_of_week") {
        for (const day of ctx.week!.days) {
          resolvedCols.push({
            name: day.day_short.slice(0, 1),
            width: 1,
            label: "horizontal",
            tone: day.is_sunday ? "sunday" : day.is_saturday ? "saturday" : "normal",
            bg_color: null,
            border_left: "thin",
            border_right: "none",
            text_align: "center",
            text_color: null,
            text_style: "normal",
          });
        }
      } else if (typeof colsSpec === "number") {
        const count = Math.max(1, Math.floor(colsSpec));
        for (let i = 0; i < count; i++) {
          resolvedCols.push({
            name: "",
            width: 1,
            label: "horizontal",
            tone: "normal",
            bg_color: null,
            border_left: i === 0 && defaultRowLabelWidth === 0 ? "none" : "thin",
            border_right: "none",
            text_align: "center",
            text_color: null,
            text_style: "normal",
          });
        }
      } else {
        const walkColumns = (
          entries: TableColumnEntryConfig[],
          level: number,
          inherited: {
            bg_color: string | null;
            label: TableLabelOrientation;
            text_align: TextAlign;
            text_color: string | null;
            text_style: TextStyle;
          },
        ): void => {
          for (const entry of entries) {
            if (typeof entry === "string") {
              resolvedCols.push({
                name: entry,
                width: 1,
                label: inherited.label,
                tone: "normal",
                bg_color: inherited.bg_color,
                border_left: "thin",
                border_right: "none",
                text_align: inherited.text_align,
                text_color: inherited.text_color,
                text_style: inherited.text_style,
              });
            } else if (entry.columns && entry.columns.length > 0) {
              const startIndex = resolvedCols.length;
              const bdr = normalizeBorderConfig(entry.border, "column.border");
              const nextInherited = {
                bg_color: entry.bg_color ?? inherited.bg_color,
                label: entry.label ?? inherited.label,
                text_align: entry.text_align ?? inherited.text_align,
                text_color: entry.text_color ?? inherited.text_color,
                text_style: entry.text_style ?? inherited.text_style,
              };
              walkColumns(entry.columns, level + 1, nextInherited);
              const span = resolvedCols.length - startIndex;
              if (span > 0) {
                if (bdr.left) resolvedCols[startIndex]!.border_left = bdr.left;
                if (bdr.right) resolvedCols[startIndex + span - 1]!.border_right = bdr.right;
                rawGroups.push({
                  level,
                  name: entry.name,
                  start_index: startIndex,
                  span,
                  bg_color: entry.bg_color ?? null,
                  border_left: bdr.left,
                  border_right: bdr.right,
                  text_align: nextInherited.text_align,
                  text_color: nextInherited.text_color,
                  text_style: entry.text_style ?? "bold",
                });
              }
            } else {
              const bdr = normalizeBorderConfig(entry.border, "column.border");
              resolvedCols.push({
                name: entry.name,
                width: entry.width ?? 1,
                label: entry.label ?? inherited.label,
                tone: "normal",
                bg_color: entry.bg_color ?? inherited.bg_color,
                border_left: bdr.left ?? "thin",
                border_right: bdr.right ?? "none",
                text_align: entry.text_align ?? inherited.text_align,
                text_color: entry.text_color ?? inherited.text_color,
                text_style: entry.text_style ?? inherited.text_style,
              });
            }
          }
        };
        walkColumns(colsSpec as TableColumnEntryConfig[], 0, {
          bg_color: null,
          label: "horizontal",
          text_align: "center",
          text_color: null,
          text_style: "normal",
        });
      }

      const maxLevel = rawGroups.reduce((m, g) => Math.max(m, g.level), -1);
      const headerLevels: ResolvedTableGroup[][] = [];
      for (let lvl = 0; lvl <= maxLevel; lvl++) {
        headerLevels.push(
          rawGroups
            .filter((g) => g.level === lvl)
            .map(
              ({
                name,
                start_index,
                span,
                bg_color,
                border_left,
                border_right,
                text_align,
                text_color,
                text_style,
              }) => ({
                name,
                start_index,
                span,
                bg_color,
                border_left,
                border_right,
                text_align,
                text_color,
                text_style,
              }),
            ),
        );
      }

      return {
        kind: "table",
        size,
        row_label: b.row_label ?? defaultRowLabel,
        row_label_width_mm:
          b.row_label_width !== undefined
            ? parseGapMm(b.row_label_width, "row_label_width")
            : defaultRowLabelWidth,
        header_height_mm:
          b.header_height !== undefined
            ? parseGapMm(b.header_height, "header_height")
            : null,
        rows: resolvedRows,
        columns: resolvedCols,
        header_levels: headerLevels,
      };
    }
    case "week_days": {
      return {
        kind: "week_days",
        size,
        days: ctx.week!.days,
      };
    }
    case "mini_calendar": {
      const wk = ctx.week!;
      const highlight = new Set(wk.days.map((d) => d.iso));
      return {
        kind: "mini_calendar",
        size,
        calendar: buildMiniCalendar(wk.owner_year, wk.owner_month, ctx.config, highlight, ctx.eventMap),
      };
    }
    case "checklist": {
      return {
        kind: "checklist",
        size,
        title: interpolate(b.title ?? "", ctx),
        rows: typeof b.rows === "number" ? b.rows : 4,
      };
    }
    case "grid": {
      return {
        kind: "grid",
        size,
        title: interpolate(b.title ?? "", ctx),
        style: b.style ?? ctx.config.grid.style,
        spacing_mm: b.spacing_mm ?? b.pitch_mm ?? ctx.config.grid.spacing_mm,
        border: b.border ?? true,
      };
    }
  }
}

function sanitizeNodeAnchors(node: ResolvedNode, validAnchors: Set<string>): void {
  const safe = (a: string | null): string | null => (a && validAnchors.has(a) ? a : null);
  if (node.kind === "container") {
    for (const child of node.items) sanitizeNodeAnchors(child, validAnchors);
  } else if (node.kind === "header") {
    node.title_anchor = safe(node.title_anchor);
    node.overview_anchor = safe(node.overview_anchor);
    node.next_anchor = safe(node.next_anchor);
  } else if (node.kind === "yearly_overview") {
    for (const m of node.months) m.target_anchor = safe(m.target_anchor);
  } else if (node.kind === "month_grid" || node.kind === "mini_calendar") {
    node.calendar.target_anchor = safe(node.calendar.target_anchor);
  }
}

function containsBlock(nodes: LayoutNodeConfig[] | undefined, type: string): boolean {
  if (!nodes) return false;
  for (const n of nodes) {
    if (isContainer(n)) {
      if (containsBlock(n.items, type)) return true;
    } else if (n.block === type) {
      return true;
    }
  }
  return false;
}

export function buildJournalPlan(config: JournalConfig): JournalPlan {
  const startIso = config.calendar.start_date!;
  const endIso = config.calendar.end_date!;
  const months = listMonthsInRange(startIso, endIso);
  const eventMap = buildEventMap(config);
  const { byMonth, allWeeks } = buildWeeksForRange(config, months, eventMap);

  const units: PlannedUnit[] = [];
  const usedAnchors = new Map<string, number>();
  const uniqueAnchor = (base: string): string => {
    const count = usedAnchors.get(base) ?? 0;
    usedAnchors.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let overviewAnchor = "overview";
  let overviewAssigned = false;

  const emitTemplate = (
    tpl: PageTemplateConfig,
    ctx: ExpandContext,
    anchorBase: string,
    bookmarkLevel: number,
  ) => {
    const count = tpl.count !== undefined ? Math.max(0, Math.floor(tpl.count)) : 1;
    for (let i = 1; i <= count; i++) {
      const iterCtx: ExpandContext = { ...ctx, pageIndex: i, pageTotal: count };
      const isOverview =
        !overviewAssigned &&
        (containsBlock(tpl.page, "yearly_overview") ||
          containsBlock(tpl.left, "yearly_overview") ||
          containsBlock(tpl.right, "yearly_overview"));

      const rawBase = isOverview ? overviewAnchor : count > 1 ? `${anchorBase}-${i}` : anchorBase;
      const anchor = uniqueAnchor(rawBase);
      if (isOverview) {
        overviewAnchor = anchor;
        overviewAssigned = true;
      }

      const bookmark = i === 1 || count === 1 ? interpolate(tpl.name ?? "", iterCtx) : "";
      if (tpl.page) {
        units.push({
          kind: "single",
          anchor,
          bookmark,
          bookmark_level: bookmarkLevel,
          side: i % 2 === 1 ? "right" : "left",
          page: tpl.page.map((n) => resolveNode(n, iterCtx)),
        });
      } else {
        units.push({
          kind: "spread",
          anchor,
          bookmark,
          bookmark_level: bookmarkLevel,
          side: "left",
          left: tpl.left!.map((n) => resolveNode(n, iterCtx)),
          right: tpl.right!.map((n) => resolveNode(n, iterCtx)),
        });
      }
    }
  };

  for (let idx = 0; idx < config.pages.length; idx++) {
    const entry = config.pages[idx]!;
    const repeat = "repeat" in entry ? entry.repeat : undefined;

    if (repeat === undefined) {
      emitTemplate(
        entry,
        { config, months, eventMap, overviewAnchor, pageIndex: 1, pageTotal: 1 },
        `page-${idx + 1}`,
        1,
      );
    } else if (repeat === "weekly") {
      for (const week of allWeeks) {
        emitTemplate(
          entry,
          {
            config,
            months,
            eventMap,
            overviewAnchor,
            month: { year: week.owner_year, month: week.owner_month, firstWeekAnchor: week.id },
            week,
            pageIndex: 1,
            pageTotal: 1,
          },
          week.id,
          2,
        );
      }
    } else if (repeat === "monthly") {
      const mEntry = entry as MonthlyLoopEntryConfig;
      const items = mEntry.items ?? [mEntry];
      for (const { year, month } of months) {
        const mWeeks = byMonth.get(monthKey(year, month)) ?? [];
        const firstWeekAnchor = mWeeks[0]?.id ?? null;
        const mAnchor = monthAnchor(year, month);
        let claimedMonthAnchor = false;

        for (let j = 0; j < items.length; j++) {
          const item = items[j]!;
          const itemRepeat = "repeat" in item ? item.repeat : undefined;
          if (itemRepeat === "weekly") {
            for (const week of mWeeks) {
              const base = claimedMonthAnchor ? week.id : ((claimedMonthAnchor = true), mAnchor);
              emitTemplate(
                item,
                {
                  config,
                  months,
                  eventMap,
                  overviewAnchor,
                  month: { year, month, firstWeekAnchor },
                  week,
                  pageIndex: 1,
                  pageTotal: 1,
                },
                base,
                2,
              );
            }
          } else {
            const base = claimedMonthAnchor
              ? `${mAnchor}-${j + 1}`
              : ((claimedMonthAnchor = true), mAnchor);
            emitTemplate(
              item,
              {
                config,
                months,
                eventMap,
                overviewAnchor,
                month: { year, month, firstWeekAnchor },
                pageIndex: 1,
                pageTotal: 1,
              },
              base,
              1,
            );
          }
        }
      }
    }
  }

  // Guarantee every hyperlink target resolves to a real anchor in the document.
  const validAnchors = new Set(units.map((u) => u.anchor));
  for (const unit of units) {
    if (unit.page) unit.page.forEach((n) => sanitizeNodeAnchors(n, validAnchors));
    if (unit.left) unit.left.forEach((n) => sanitizeNodeAnchors(n, validAnchors));
    if (unit.right) unit.right.forEach((n) => sanitizeNodeAnchors(n, validAnchors));
  }

  return {
    meta: {
      year: config.calendar.year,
      start_date: startIso,
      end_date: endIso,
      week_start: config.calendar.week_start,
    },
    paper: config.paper,
    grid: config.grid,
    theme: config.theme,
    goodnotes: config.goodnotes,
    units,
  };
}
