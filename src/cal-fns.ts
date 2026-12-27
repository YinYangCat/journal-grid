import type { ExprFn, ExprValue } from "./expr.js";
import type { WeekStart } from "./schema.js";

export interface CalendarRuntimeEvent {
  label: string;
  bg_color: string | null;
  text_color: string | null;
}

export interface CalendarRuntimeLegend {
  name: string;
  bg_color: string;
  text_color?: string;
}

export interface CalendarRuntimeContext {
  week_start: WeekStart;
  start_date: string; // "YYYY-MM-DD"
  end_date: string; // "YYYY-MM-DD"
  weekend_days: number[]; // 0=Sun .. 6=Sat
  month_short: Record<string | number, string> | string[]; // KV map 1..12 or 0-based array
  day_short: Record<string | number, string> | string[]; // KV map 0..6 or 0-based array
  events: Map<string, CalendarRuntimeEvent[]> | Record<string, CalendarRuntimeEvent[]>;
  calendars: CalendarRuntimeLegend[];
  default_badge_bg?: string;
}

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;
const DEFAULT_BADGE_BG = "#FDE2D8";
const MS_PER_DAY = 86400000;

// ---- Pure UTC Date Primitives (matching src/planner.ts conventions) ----

function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d));
}

function formatIsoDateUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysUtc(dt: Date, days: number): Date {
  const next = new Date(dt.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function daysInMonthUtc(year: number, month: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return 0;
  }
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidDateUtc(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12 || day < 1) {
    return false;
  }
  return day <= daysInMonthUtc(year, month);
}

function isoWeekNumberUtc(dt: Date): { week: number; year: number } {
  const copy = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
  const dayNum = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((copy.getTime() - yearStart.getTime()) / MS_PER_DAY + 1) / 7);
  return { week, year: copy.getUTCFullYear() };
}

function startOfWeekUtc(dt: Date, weekStart: WeekStart): Date {
  const dow = dt.getUTCDay();
  const offset = weekStart === "monday" ? (dow + 6) % 7 : dow;
  return addDaysUtc(dt, -offset);
}

function weekdayOrderUtc(weekStart: WeekStart): number[] {
  return weekStart === "monday" ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

// 366-day leap-year reference table (index 0..365 -> Jan 1 .. Dec 31, including Feb 29 at index 59)
const LEAP_YEAR_DAYS: ReadonlyArray<{ month: number; day: number }> = (() => {
  const out: Array<{ month: number; day: number }> = [];
  for (let m = 1; m <= 12; m++) {
    const count = daysInMonthUtc(2000, m);
    for (let d = 1; d <= count; d++) {
      out.push({ month: m, day: d });
    }
  }
  return out;
})();

interface CalWeekDay {
  iso: string;
  year: number;
  month: number;
  day: number;
  in_range: boolean;
}

interface CalWeek {
  iso_week: number;
  iso_year: number;
  week_num: number;
  start_iso: string;
  end_iso: string;
  range_label: string;
  days: CalWeekDay[];
  day_isos: Set<string>;
}

function asInt(val: ExprValue | undefined): number {
  if (typeof val !== "number" || !Number.isInteger(val)) return NaN;
  return val;
}

export function createCalendarFunctions(ctx: CalendarRuntimeContext): Record<string, ExprFn> {
  const startDt = parseIsoDateUtc(ctx.start_date);
  const endDt = parseIsoDateUtc(ctx.end_date);
  const rangeStartIso = formatIsoDateUtc(startDt);
  const rangeEndIso = formatIsoDateUtc(endDt);
  const order = weekdayOrderUtc(ctx.week_start);
  const defaultBadgeBg = ctx.default_badge_bg ?? DEFAULT_BADGE_BG;

  const getMonthShort = (month: number): string => {
    if (Array.isArray(ctx.month_short)) {
      return ctx.month_short[month - 1] ?? "";
    }
    return ctx.month_short[month] ?? ctx.month_short[String(month)] ?? "";
  };

  const getEventsForIso = (iso: string): CalendarRuntimeEvent[] => {
    if (ctx.events instanceof Map) {
      return ctx.events.get(iso) ?? [];
    }
    return Object.prototype.hasOwnProperty.call(ctx.events, iso) ? (ctx.events[iso] ?? []) : [];
  };

  // Precompute months in range
  const months: Array<{ year: number; month: number }> = [];
  {
    let cursor = new Date(Date.UTC(startDt.getUTCFullYear(), startDt.getUTCMonth(), 1));
    const endMonthLimit = new Date(Date.UTC(endDt.getUTCFullYear(), endDt.getUTCMonth(), 1));
    while (cursor.getTime() <= endMonthLimit.getTime()) {
      months.push({ year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() + 1 });
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
    }
  }

  // Precompute weeks in range & assign to months using the exact anchor rule from src/planner.ts
  const allWeeks: CalWeek[] = [];
  const weeksByMonth = new Map<string, CalWeek[]>();
  {
    let cursor = startOfWeekUtc(startDt, ctx.week_start);
    while (cursor.getTime() <= endDt.getTime()) {
      const days: CalWeekDay[] = [];
      const dayIsos = new Set<string>();
      for (let i = 0; i < 7; i++) {
        const dt = addDaysUtc(cursor, i);
        const iso = formatIsoDateUtc(dt);
        dayIsos.add(iso);
        days.push({
          iso,
          year: dt.getUTCFullYear(),
          month: dt.getUTCMonth() + 1,
          day: dt.getUTCDate(),
          in_range: iso >= rangeStartIso && iso <= rangeEndIso,
        });
      }

      const thursday = addDaysUtc(cursor, ctx.week_start === "monday" ? 3 : 4);
      const { week: isoWeek, year: isoYear } = isoWeekNumberUtc(thursday);
      const first = days[0]!;
      const last = days[6]!;
      const anchorDay = days.find((d) => d.in_range) ?? first;
      const jan1 = new Date(Date.UTC(anchorDay.year, 0, 1));
      const firstWeekStart = startOfWeekUtc(jan1, ctx.week_start);
      const weekNum = Math.max(
        1,
        Math.floor((cursor.getTime() - firstWeekStart.getTime()) / (7 * MS_PER_DAY)) + 1,
      );

      const firstMon = getMonthShort(first.month);
      const lastMon = getMonthShort(last.month);
      const rangeLabel =
        first.month === last.month
          ? `${firstMon} ${first.day} – ${last.day}`
          : `${firstMon} ${first.day} – ${lastMon} ${last.day}`;

      const wk: CalWeek = {
        iso_week: isoWeek,
        iso_year: isoYear,
        week_num: weekNum,
        start_iso: first.iso,
        end_iso: last.iso,
        range_label: rangeLabel,
        days,
        day_isos: dayIsos,
      };
      allWeeks.push(wk);

      const key = monthKey(anchorDay.year, anchorDay.month);
      const list = weeksByMonth.get(key) ?? [];
      list.push(wk);
      weeksByMonth.set(key, list);

      cursor = addDaysUtc(cursor, 7);
    }
  }

  const getWeek = (y: number, m: number, w: number): CalWeek | undefined => {
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(w) || w < 0) {
      return undefined;
    }
    const list = weeksByMonth.get(monthKey(y, m));
    if (!list || w >= list.length) return undefined;
    return list[w];
  };

  const getWeekDay = (y: number, m: number, w: number, d: number): CalWeekDay | undefined => {
    if (!Number.isInteger(d) || d < 0 || d > 6) return undefined;
    const wk = getWeek(y, m, w);
    return wk?.days[d];
  };

  const formattedRangeLabel = `${getMonthShort(startDt.getUTCMonth() + 1)} ${startDt.getUTCDate()}, ${startDt.getUTCFullYear()} – ${getMonthShort(endDt.getUTCMonth() + 1)} ${endDt.getUTCDate()}, ${endDt.getUTCFullYear()}`;

  return {
    days_in_month(y: ExprValue, m: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      if (Number.isNaN(yr) || Number.isNaN(mo) || mo < 1 || mo > 12) return 0;
      return daysInMonthUtc(yr, mo);
    },

    first_weekday_col(y: ExprValue, m: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      if (Number.isNaN(yr) || Number.isNaN(mo) || mo < 1 || mo > 12) return -1;
      const dow = new Date(Date.UTC(yr, mo - 1, 1)).getUTCDay();
      return order.indexOf(dow);
    },

    is_valid_date(y: ExprValue, m: ExprValue, d: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da)) return false;
      return isValidDateUtc(yr, mo, da);
    },

    weekday(y: ExprValue, m: ExprValue, d: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da) || !isValidDateUtc(yr, mo, da)) {
        return -1;
      }
      return new Date(Date.UTC(yr, mo - 1, da)).getUTCDay();
    },

    weekday_col(c: ExprValue): ExprValue {
      const col = asInt(c);
      if (Number.isNaN(col) || col < 0 || col > 6) return -1;
      return order[col]!;
    },

    is_weekend(dow: ExprValue): ExprValue {
      const d = asInt(dow);
      if (Number.isNaN(d)) return false;
      return ctx.weekend_days.includes(d);
    },

    iso_date(y: ExprValue, m: ExprValue, d: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da) || !isValidDateUtc(yr, mo, da)) {
        return "";
      }
      return `${yr}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
    },

    cal_day_month(i: ExprValue): ExprValue {
      const idx = asInt(i);
      if (Number.isNaN(idx) || idx < 0 || idx >= LEAP_YEAR_DAYS.length) return 0;
      return LEAP_YEAR_DAYS[idx]!.month;
    },

    cal_day_of_month(i: ExprValue): ExprValue {
      const idx = asInt(i);
      if (Number.isNaN(idx) || idx < 0 || idx >= LEAP_YEAR_DAYS.length) return 0;
      return LEAP_YEAR_DAYS[idx]!.day;
    },

    months_in_range(): ExprValue {
      return months.length;
    },

    range_month_year(i: ExprValue): ExprValue {
      const idx = asInt(i);
      if (Number.isNaN(idx) || idx < 0 || idx >= months.length) return 0;
      return months[idx]!.year;
    },

    range_month_num(i: ExprValue): ExprValue {
      const idx = asInt(i);
      if (Number.isNaN(idx) || idx < 0 || idx >= months.length) return 0;
      return months[idx]!.month;
    },

    weeks_in_month(y: ExprValue, m: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      if (Number.isNaN(yr) || Number.isNaN(mo)) return 0;
      return (weeksByMonth.get(monthKey(yr, mo)) ?? []).length;
    },

    weeks_in_range(): ExprValue {
      return allWeeks.length;
    },

    week_day_year(y: ExprValue, m: ExprValue, w: ExprValue, d: ExprValue): ExprValue {
      return getWeekDay(asInt(y), asInt(m), asInt(w), asInt(d))?.year ?? 0;
    },

    week_day_month(y: ExprValue, m: ExprValue, w: ExprValue, d: ExprValue): ExprValue {
      return getWeekDay(asInt(y), asInt(m), asInt(w), asInt(d))?.month ?? 0;
    },

    week_day_num(y: ExprValue, m: ExprValue, w: ExprValue, d: ExprValue): ExprValue {
      return getWeekDay(asInt(y), asInt(m), asInt(w), asInt(d))?.day ?? 0;
    },

    week_range_label(y: ExprValue, m: ExprValue, w: ExprValue): ExprValue {
      return getWeek(asInt(y), asInt(m), asInt(w))?.range_label ?? "";
    },

    week_num(y: ExprValue, m: ExprValue, w: ExprValue): ExprValue {
      return getWeek(asInt(y), asInt(m), asInt(w))?.week_num ?? 0;
    },

    iso_week(y: ExprValue, m: ExprValue, w: ExprValue): ExprValue {
      return getWeek(asInt(y), asInt(m), asInt(w))?.iso_week ?? 0;
    },

    week_start_iso(y: ExprValue, m: ExprValue, w: ExprValue): ExprValue {
      return getWeek(asInt(y), asInt(m), asInt(w))?.start_iso ?? "";
    },

    is_day_in_week(
      y: ExprValue,
      m: ExprValue,
      d: ExprValue,
      wy: ExprValue,
      wm: ExprValue,
      w: ExprValue,
    ): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da) || !isValidDateUtc(yr, mo, da)) {
        return false;
      }
      const wk = getWeek(asInt(wy), asInt(wm), asInt(w));
      if (!wk) return false;
      const iso = `${yr}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
      return wk.day_isos.has(iso);
    },

    date_range_label(): ExprValue {
      return formattedRangeLabel;
    },

    events_text(y: ExprValue, m: ExprValue, d: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da) || !isValidDateUtc(yr, mo, da)) {
        return "";
      }
      const iso = `${yr}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
      return getEventsForIso(iso)
        .map((e) => e.label)
        .join(" · ");
    },

    has_events(y: ExprValue, m: ExprValue, d: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da) || !isValidDateUtc(yr, mo, da)) {
        return false;
      }
      const iso = `${yr}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
      return getEventsForIso(iso).length > 0;
    },

    badge_colors(y: ExprValue, m: ExprValue, d: ExprValue): ExprValue {
      const yr = asInt(y);
      const mo = asInt(m);
      const da = asInt(d);
      if (Number.isNaN(yr) || Number.isNaN(mo) || Number.isNaN(da) || !isValidDateUtc(yr, mo, da)) {
        return [];
      }
      const iso = `${yr}-${String(mo).padStart(2, "0")}-${String(da).padStart(2, "0")}`;
      const seen = new Set<string>();
      const out: string[] = [];
      for (const ev of getEventsForIso(iso)) {
        const bg = ev.bg_color ?? defaultBadgeBg;
        if (seen.has(bg)) continue;
        seen.add(bg);
        out.push(bg);
        if (out.length >= 4) break;
      }
      return out;
    },

    calendars_count(): ExprValue {
      return ctx.calendars.length;
    },

    calendar_name(i: ExprValue): ExprValue {
      const idx = asInt(i);
      if (Number.isNaN(idx) || idx < 0 || idx >= ctx.calendars.length) return "";
      return ctx.calendars[idx]!.name;
    },

    calendar_color(i: ExprValue): ExprValue {
      const idx = asInt(i);
      if (Number.isNaN(idx) || idx < 0 || idx >= ctx.calendars.length) return "";
      return ctx.calendars[idx]!.bg_color;
    },
  };
}
