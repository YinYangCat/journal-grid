import {
  type GridStyle,
  type JournalConfig,
  type MonthlyCalendarItemConfig,
  type MonthlyTrackerItemConfig,
  type WeeklyHobonichiItemConfig,
  type WeekStart,
} from "./schema.js";

export interface PlannedDay {
  iso: string; // YYYY-MM-DD
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  weekday: number; // 0=Sun .. 6=Sat
  day_short: string;
  month_short: string;
  is_weekend: boolean;
  is_saturday: boolean;
  is_sunday: boolean;
  in_range: boolean;
}

export interface MiniCalendarCell {
  day: number | null;
  iso: string | null;
  is_weekend: boolean;
  is_saturday: boolean;
  is_sunday: boolean;
  in_current_week?: boolean;
}

export interface MiniCalendarMonth {
  year: number;
  month: number; // 1..12
  label: string;
  short_label: string;
  target_anchor: string;
  weekday_headers: string[];
  weeks: MiniCalendarCell[][];
}

export interface PlannedWeek {
  id: string; // e.g. "w-2027-01-04"
  iso_week: number;
  iso_week_year: number;
  owner_year: number;
  owner_month: number; // 1..12
  start_iso: string;
  end_iso: string;
  header_range: string; // e.g. "Jan 4 – 10" or "Jan 25 – 31"
  days: PlannedDay[];
}

export interface NavItem {
  label: string;
  anchor: string;
  year: number;
  month: number;
}

export type PlannedSpread =
  | {
      kind: "cover";
      anchor: string;
      bookmark: string;
      title: string;
      subtitle: string;
      year_label: string;
      date_range_label: string;
    }
  | {
      kind: "yearly_overview";
      anchor: string;
      bookmark: string;
      title: string;
      columns: number;
      months: MiniCalendarMonth[];
    }
  | {
      kind: "monthly_tracker";
      anchor: string;
      bookmark: string;
      year: number;
      month: number;
      month_name: string;
      month_short: string;
      title: string;
      days: PlannedDay[];
      habits: string[];
      blank_rows: number;
      show_goals_box: boolean;
      show_notes_box: boolean;
      first_week_anchor: string | null;
    }
  | {
      kind: "monthly_calendar";
      anchor: string;
      bookmark: string;
      year: number;
      month: number;
      month_name: string;
      month_short: string;
      calendar: MiniCalendarMonth;
      show_notes_strip: boolean;
      first_week_anchor: string | null;
    }
  | {
      kind: "weekly_hobonichi";
      anchor: string;
      bookmark: string;
      year: number;
      month: number;
      month_name: string;
      month_short: string;
      month_anchor: string;
      week: PlannedWeek;
      show_week_number: boolean;
      mini_calendar: MiniCalendarMonth | null;
      right_page: {
        layout: "grid" | "split_tracker_notes" | "lined";
        header_label: string;
        mini_habits: string[];
      };
    }
  | {
      kind: "notes";
      anchor: string;
      bookmark: string;
      title: string;
      page_index: number;
      total_pages: number;
      grid_style: GridStyle;
    };

export interface JournalPlan {
  meta: {
    year: number;
    start_date: string;
    end_date: string;
    week_start: WeekStart;
    total_spreads: number;
  };
  paper: JournalConfig["paper"];
  grid: JournalConfig["grid"];
  theme: JournalConfig["theme"];
  goodnotes: JournalConfig["goodnotes"];
  nav: {
    yearly_anchor: string | null;
    months: NavItem[];
  };
  spreads: PlannedSpread[];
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
  const dayNum = copy.getUTCDay() || 7; // Mon=1 .. Sun=7
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum); // Nearest Thursday
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((copy.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { week, year: copy.getUTCFullYear() };
}

export function startOfWeek(dt: Date, weekStart: WeekStart): Date {
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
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

function makePlannedDay(
  dt: Date,
  config: JournalConfig,
  rangeStartIso: string,
  rangeEndIso: string,
): PlannedDay {
  const iso = formatIsoDate(dt);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1;
  const day = dt.getUTCDate();
  const weekday = dt.getUTCDay();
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
    in_range: iso >= rangeStartIso && iso <= rangeEndIso,
  };
}

export function buildMiniCalendar(
  year: number,
  month: number,
  config: JournalConfig,
  highlightIsos?: Set<string>,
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
    });
  }

  for (let day = 1; day <= totalDays; day++) {
    const dt = new Date(Date.UTC(year, month - 1, day));
    const dow = dt.getUTCDay();
    const iso = formatIsoDate(dt);
    cells.push({
      day,
      iso,
      is_weekend: config.calendar.weekend_days.includes(dow),
      is_saturday: dow === 6,
      is_sunday: dow === 0,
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
): Map<string, PlannedWeek[]> {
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

  for (let cursor = firstWeekStart; cursor <= lastDate; cursor = addDays(cursor, 7)) {
    const days: PlannedDay[] = [];
    for (let i = 0; i < 7; i++) {
      days.push(makePlannedDay(addDays(cursor, i), config, startIso, endIso));
    }

    // Assign week to the month of its midpoint day (index 3 -> Thu for Mon-start, Wed for Sun-start),
    // clamped into the requested month list so boundary weeks are never dropped or duplicated.
    const midpoint = days[3]!;
    let ownerYear = midpoint.year;
    let ownerMonth = midpoint.month;
    let key = monthKey(ownerYear, ownerMonth);
    if (!monthKeys.has(key)) {
      const midIso = midpoint.iso;
      if (midIso < startIso) {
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
    const { week: isoWeek, year: isoWeekYear } = getIsoWeek(addDays(cursor, 3));
    const headerRange =
      firstDay.month === lastDay.month
        ? `${firstDay.month_short} ${firstDay.day} – ${lastDay.day}`
        : `${firstDay.month_short} ${firstDay.day} – ${lastDay.month_short} ${lastDay.day}`;

    const plannedWeek: PlannedWeek = {
      id: `w-${firstDay.iso}`,
      iso_week: isoWeek,
      iso_week_year: isoWeekYear,
      owner_year: ownerYear,
      owner_month: ownerMonth,
      start_iso: firstDay.iso,
      end_iso: lastDay.iso,
      header_range: headerRange,
      days,
    };

    byMonth.get(key)!.push(plannedWeek);
  }

  return byMonth;
}

export function buildJournalPlan(config: JournalConfig): JournalPlan {
  const startIso = config.calendar.start_date!;
  const endIso = config.calendar.end_date!;
  const months = listMonthsInRange(startIso, endIso);
  const weeksByMonth = buildWeeksForRange(config, months);

  const spreads: PlannedSpread[] = [];
  let yearlyAnchor: string | null = null;
  const navMonths: NavItem[] = months.map(({ year, month }) => ({
    label: config.calendar.month_short_names[month - 1] ?? "",
    anchor: monthAnchor(year, month),
    year,
    month,
  }));

  for (const section of config.sections) {
    if (section.type === "cover") {
      const startYear = parseIsoDate(startIso).getUTCFullYear();
      const endYear = parseIsoDate(endIso).getUTCFullYear();
      const yearLabel =
        section.show_year === false
          ? ""
          : startYear === endYear
            ? String(startYear)
            : `${startYear}–${endYear}`;
      spreads.push({
        kind: "cover",
        anchor: "cover",
        bookmark: section.title ?? "Cover",
        title: section.title ?? "Weekly Journal",
        subtitle: section.subtitle ?? "",
        year_label: yearLabel,
        date_range_label: `${startIso} to ${endIso}`,
      });
    } else if (section.type === "yearly_overview") {
      yearlyAnchor = "yearly-overview";
      spreads.push({
        kind: "yearly_overview",
        anchor: yearlyAnchor,
        bookmark: section.title ?? `${config.calendar.year} Overview`,
        title: section.title ?? `${config.calendar.year} Overview`,
        columns: section.columns ?? 3,
        months: months.map(({ year, month }) => buildMiniCalendar(year, month, config)),
      });
    } else if (section.type === "monthly_loop") {
      for (const { year, month } of months) {
        const mName = config.calendar.month_names[month - 1] ?? "";
        const mShort = config.calendar.month_short_names[month - 1] ?? "";
        const mAnchor = monthAnchor(year, month);
        const mWeeks = weeksByMonth.get(monthKey(year, month)) ?? [];
        const firstWeekAnchor = mWeeks[0]?.id ?? null;

        let assignedMonthAnchor = false;
        const claimAnchor = (fallback: string): string => {
          if (!assignedMonthAnchor) {
            assignedMonthAnchor = true;
            return mAnchor;
          }
          return fallback;
        };

        for (const item of section.items) {
          if (item.type === "monthly_tracker") {
            const cfg = item as MonthlyTrackerItemConfig;
            const totalDays = daysInMonth(year, month);
            const days: PlannedDay[] = [];
            for (let d = 1; d <= totalDays; d++) {
              days.push(makePlannedDay(new Date(Date.UTC(year, month - 1, d)), config, startIso, endIso));
            }
            spreads.push({
              kind: "monthly_tracker",
              anchor: claimAnchor(`${mAnchor}-tracker`),
              bookmark: `${mName} ${year} — ${cfg.title ?? "Tracker"}`,
              year,
              month,
              month_name: mName,
              month_short: mShort,
              title: cfg.title ?? "Monthly Tracker",
              days,
              habits: cfg.habits ?? [],
              blank_rows: cfg.blank_rows ?? 4,
              show_goals_box: cfg.show_goals_box ?? true,
              show_notes_box: cfg.show_notes_box ?? true,
              first_week_anchor: firstWeekAnchor,
            });
          } else if (item.type === "monthly_calendar") {
            const cfg = item as MonthlyCalendarItemConfig;
            spreads.push({
              kind: "monthly_calendar",
              anchor: claimAnchor(`${mAnchor}-cal`),
              bookmark: `${mName} ${year} — Calendar`,
              year,
              month,
              month_name: mName,
              month_short: mShort,
              calendar: buildMiniCalendar(year, month, config),
              show_notes_strip: cfg.show_notes_strip ?? true,
              first_week_anchor: firstWeekAnchor,
            });
          } else if (item.type === "weekly_hobonichi") {
            const cfg = item as WeeklyHobonichiItemConfig;
            for (const week of mWeeks) {
              const highlight = new Set(week.days.map((d) => d.iso));
              spreads.push({
                kind: "weekly_hobonichi",
                anchor: assignedMonthAnchor ? week.id : claimAnchor(week.id),
                bookmark: `W${String(week.iso_week).padStart(2, "0")} (${week.header_range})`,
                year,
                month,
                month_name: mName,
                month_short: mShort,
                month_anchor: mAnchor,
                week,
                show_week_number: cfg.show_week_number ?? true,
                mini_calendar:
                  cfg.show_mini_calendar === false
                    ? null
                    : buildMiniCalendar(year, month, config, highlight),
                right_page: {
                  layout: cfg.right_page?.layout ?? "grid",
                  header_label: cfg.right_page?.header_label ?? "Notes & Tasks",
                  mini_habits: cfg.right_page?.mini_habits ?? [],
                },
              });
            }
          }
        }
      }
    } else if (section.type === "notes") {
      const count = Math.max(0, Math.floor(section.count));
      for (let i = 1; i <= count; i++) {
        spreads.push({
          kind: "notes",
          anchor: `notes-${i}`,
          bookmark: i === 1 ? (section.title ?? "Notes") : "",
          title: section.title ?? "Notes",
          page_index: i,
          total_pages: count,
          grid_style: section.grid_style ?? config.grid.style,
        });
      }
    }
  }

  return {
    meta: {
      year: config.calendar.year,
      start_date: startIso,
      end_date: endIso,
      week_start: config.calendar.week_start,
      total_spreads: spreads.length,
    },
    paper: config.paper,
    grid: config.grid,
    theme: config.theme,
    goodnotes: config.goodnotes,
    nav: {
      yearly_anchor: yearlyAnchor,
      months: navMonths,
    },
    spreads,
  };
}
