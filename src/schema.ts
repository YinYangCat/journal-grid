export type WeekStart = "monday" | "sunday";
export type PaperPreset = "hobonichi-weeks" | "b6-slim" | "a5" | "custom";
export type PageMode = "single" | "spread";
export type GridStyle = "square" | "dot" | "lined" | "blank";

export interface MarginsMm {
  top: number;
  bottom: number;
  inner: number;
  outer: number;
}

export interface PaperConfig {
  preset: PaperPreset;
  width_mm: number;
  height_mm: number;
  margins_mm: MarginsMm;
  page_mode: PageMode;
}

export interface GridConfig {
  style: GridStyle;
  pitch_mm: number;
}

export interface ThemeConfig {
  font_family: string;
  ink: string;
  muted: string;
  accent: string;
  saturday_accent: string;
  grid_line: string;
  rule_line: string;
  surface: string;
  weekend_tint: string;
}

export interface GoodNotesConfig {
  hyperlinks: boolean;
  bookmarks: boolean;
}

export interface CalendarConfig {
  year: number;
  start_date?: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD
  week_start: WeekStart;
  month_names: string[];
  month_short_names: string[];
  day_short_names: string[]; // Indexed 0=Sun .. 6=Sat
  weekend_days: number[]; // Indexed 0=Sun .. 6=Sat
}

export interface CoverSectionConfig {
  type: "cover";
  title?: string;
  subtitle?: string;
  show_year?: boolean;
}

export interface YearlyOverviewSectionConfig {
  type: "yearly_overview";
  title?: string;
  columns?: number;
}

export interface MonthlyTrackerItemConfig {
  type: "monthly_tracker";
  title?: string;
  habits?: string[];
  blank_rows?: number;
  show_goals_box?: boolean;
  show_notes_box?: boolean;
}

export interface MonthlyCalendarItemConfig {
  type: "monthly_calendar";
  show_notes_strip?: boolean;
}

export interface WeeklyRightPageConfig {
  layout: "grid" | "split_tracker_notes" | "lined";
  header_label?: string;
  mini_habits?: string[];
}

export interface WeeklyHobonichiItemConfig {
  type: "weekly_hobonichi";
  show_week_number?: boolean;
  show_mini_calendar?: boolean;
  right_page?: WeeklyRightPageConfig;
}

export type MonthlyLoopItemConfig =
  | MonthlyTrackerItemConfig
  | MonthlyCalendarItemConfig
  | WeeklyHobonichiItemConfig;

export interface MonthlyLoopSectionConfig {
  type: "monthly_loop";
  items: MonthlyLoopItemConfig[];
}

export interface NotesSectionConfig {
  type: "notes";
  count: number;
  title?: string;
  grid_style?: GridStyle;
}

export type SectionConfig =
  | CoverSectionConfig
  | YearlyOverviewSectionConfig
  | MonthlyLoopSectionConfig
  | NotesSectionConfig;

export interface JournalConfig {
  calendar: CalendarConfig;
  paper: PaperConfig;
  grid: GridConfig;
  theme: ThemeConfig;
  goodnotes: GoodNotesConfig;
  sections: SectionConfig[];
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export const PAPER_PRESETS: Record<
  Exclude<PaperPreset, "custom">,
  { width_mm: number; height_mm: number; margins_mm: MarginsMm }
> = {
  "hobonichi-weeks": {
    width_mm: 94,
    height_mm: 188,
    margins_mm: { top: 8, bottom: 8, inner: 9, outer: 6 },
  },
  "b6-slim": {
    width_mm: 105,
    height_mm: 176,
    margins_mm: { top: 9, bottom: 9, inner: 10, outer: 7 },
  },
  a5: {
    width_mm: 148,
    height_mm: 210,
    margins_mm: { top: 12, bottom: 12, inner: 14, outer: 10 },
  },
};

export const DEFAULT_MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const DEFAULT_MONTH_SHORT_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const DEFAULT_DAY_SHORT_NAMES = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

export const DEFAULT_THEME: ThemeConfig = {
  font_family: "Inter",
  ink: "#262626",
  muted: "#7A7770",
  accent: "#B84A39",
  saturday_accent: "#466982",
  grid_line: "#DDDAD3",
  rule_line: "#BDB8AE",
  surface: "#FFFFFF",
  weekend_tint: "#F7F5F0",
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function assertPositiveNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid config: "${field}" must be a positive number.`);
  }
  return value;
}

function assertNonNegativeNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid config: "${field}" must be a non-negative number.`);
  }
  return value;
}

function assertIsoDate(value: string, field: string): string {
  if (!ISO_DATE_RE.test(value)) {
    throw new Error(`Invalid config: "${field}" must be YYYY-MM-DD (got "${value}").`);
  }
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    throw new Error(`Invalid config: "${field}" is not a real calendar date ("${value}").`);
  }
  return value;
}

export function resolveConfig(raw: DeepPartial<JournalConfig> = {}): JournalConfig {
  const year = raw.calendar?.year ?? new Date().getUTCFullYear() + 1;
  if (!Number.isInteger(year) || year < 1900 || year > 2999) {
    throw new Error(`Invalid config: "calendar.year" must be an integer between 1900 and 2999.`);
  }

  const startDate = raw.calendar?.start_date
    ? assertIsoDate(raw.calendar.start_date, "calendar.start_date")
    : `${year}-01-01`;
  const endDate = raw.calendar?.end_date
    ? assertIsoDate(raw.calendar.end_date, "calendar.end_date")
    : `${year}-12-31`;

  if (startDate > endDate) {
    throw new Error(
      `Invalid config: "calendar.start_date" (${startDate}) must be <= "calendar.end_date" (${endDate}).`,
    );
  }

  const weekStart = raw.calendar?.week_start ?? "monday";
  if (weekStart !== "monday" && weekStart !== "sunday") {
    throw new Error(`Invalid config: "calendar.week_start" must be "monday" or "sunday".`);
  }

  const monthNames = raw.calendar?.month_names ?? DEFAULT_MONTH_NAMES;
  if (monthNames.length !== 12) {
    throw new Error(`Invalid config: "calendar.month_names" must have 12 entries.`);
  }

  const monthShortNames = raw.calendar?.month_short_names ?? DEFAULT_MONTH_SHORT_NAMES;
  if (monthShortNames.length !== 12) {
    throw new Error(`Invalid config: "calendar.month_short_names" must have 12 entries.`);
  }

  const dayShortNames = raw.calendar?.day_short_names ?? DEFAULT_DAY_SHORT_NAMES;
  if (dayShortNames.length !== 7) {
    throw new Error(`Invalid config: "calendar.day_short_names" must have 7 entries (Sun..Sat).`);
  }

  const weekendDays = raw.calendar?.weekend_days ?? [0, 6];
  for (const d of weekendDays) {
    if (!Number.isInteger(d) || d < 0 || d > 6) {
      throw new Error(`Invalid config: "calendar.weekend_days" entries must be integers 0..6.`);
    }
  }

  const preset = raw.paper?.preset ?? "hobonichi-weeks";
  if (
    preset !== "hobonichi-weeks" &&
    preset !== "b6-slim" &&
    preset !== "a5" &&
    preset !== "custom"
  ) {
    throw new Error(`Invalid config: unknown "paper.preset" "${String(preset)}".`);
  }

  const basePaper =
    preset === "custom" ? PAPER_PRESETS["hobonichi-weeks"] : PAPER_PRESETS[preset];

  const widthMm = assertPositiveNumber(
    raw.paper?.width_mm ?? basePaper.width_mm,
    "paper.width_mm",
  );
  const heightMm = assertPositiveNumber(
    raw.paper?.height_mm ?? basePaper.height_mm,
    "paper.height_mm",
  );

  const marginsMm: MarginsMm = {
    top: assertNonNegativeNumber(
      raw.paper?.margins_mm?.top ?? basePaper.margins_mm.top,
      "paper.margins_mm.top",
    ),
    bottom: assertNonNegativeNumber(
      raw.paper?.margins_mm?.bottom ?? basePaper.margins_mm.bottom,
      "paper.margins_mm.bottom",
    ),
    inner: assertNonNegativeNumber(
      raw.paper?.margins_mm?.inner ?? basePaper.margins_mm.inner,
      "paper.margins_mm.inner",
    ),
    outer: assertNonNegativeNumber(
      raw.paper?.margins_mm?.outer ?? basePaper.margins_mm.outer,
      "paper.margins_mm.outer",
    ),
  };

  if (marginsMm.inner + marginsMm.outer >= widthMm - 20) {
    throw new Error(`Invalid config: horizontal margins leave less than 20mm printable width.`);
  }
  if (marginsMm.top + marginsMm.bottom >= heightMm - 30) {
    throw new Error(`Invalid config: vertical margins leave less than 30mm printable height.`);
  }

  const pageMode = raw.paper?.page_mode ?? "single";
  if (pageMode !== "single" && pageMode !== "spread") {
    throw new Error(`Invalid config: "paper.page_mode" must be "single" or "spread".`);
  }

  const gridStyle = raw.grid?.style ?? "square";
  if (
    gridStyle !== "square" &&
    gridStyle !== "dot" &&
    gridStyle !== "lined" &&
    gridStyle !== "blank"
  ) {
    throw new Error(`Invalid config: invalid "grid.style" "${String(gridStyle)}".`);
  }

  const pitchMm = assertPositiveNumber(raw.grid?.pitch_mm ?? 3.55, "grid.pitch_mm");

  const theme: ThemeConfig = {
    font_family: raw.theme?.font_family ?? DEFAULT_THEME.font_family,
    ink: raw.theme?.ink ?? DEFAULT_THEME.ink,
    muted: raw.theme?.muted ?? DEFAULT_THEME.muted,
    accent: raw.theme?.accent ?? DEFAULT_THEME.accent,
    saturday_accent: raw.theme?.saturday_accent ?? DEFAULT_THEME.saturday_accent,
    grid_line: raw.theme?.grid_line ?? DEFAULT_THEME.grid_line,
    rule_line: raw.theme?.rule_line ?? DEFAULT_THEME.rule_line,
    surface: raw.theme?.surface ?? DEFAULT_THEME.surface,
    weekend_tint: raw.theme?.weekend_tint ?? DEFAULT_THEME.weekend_tint,
  };

  const goodnotes: GoodNotesConfig = {
    hyperlinks: raw.goodnotes?.hyperlinks ?? true,
    bookmarks: raw.goodnotes?.bookmarks ?? true,
  };

  const defaultSections: SectionConfig[] = [
    { type: "cover", title: "Weekly Journal", subtitle: "Hobonichi-Style Custom Edition", show_year: true },
    { type: "yearly_overview", title: `${year} Overview`, columns: 3 },
    {
      type: "monthly_loop",
      items: [
        {
          type: "monthly_tracker",
          title: "Monthly Tracker",
          habits: ["Sleep 7h+", "Exercise", "Read", "Journal", "Hydrate"],
          blank_rows: 3,
          show_goals_box: true,
          show_notes_box: true,
        },
        {
          type: "weekly_hobonichi",
          show_week_number: true,
          show_mini_calendar: true,
          right_page: { layout: "grid", header_label: "Notes & Tasks" },
        },
      ],
    },
    { type: "notes", count: 4, title: "Notes", grid_style: gridStyle },
  ];

  const sections = raw.sections && raw.sections.length > 0 ? raw.sections : defaultSections;

  return {
    calendar: {
      year,
      start_date: startDate,
      end_date: endDate,
      week_start: weekStart,
      month_names: monthNames,
      month_short_names: monthShortNames,
      day_short_names: dayShortNames,
      weekend_days: weekendDays,
    },
    paper: {
      preset,
      width_mm: widthMm,
      height_mm: heightMm,
      margins_mm: marginsMm,
      page_mode: pageMode,
    },
    grid: {
      style: gridStyle,
      pitch_mm: pitchMm,
    },
    theme,
    goodnotes,
    sections,
  };
}
