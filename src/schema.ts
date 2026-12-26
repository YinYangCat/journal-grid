export type WeekStart = "monday" | "sunday";
export type PaperPreset = "slim-tall" | "b6-slim" | "a5" | "custom";
export type PageMode = "single" | "spread";
export type GridStyle = "square" | "dot" | "lined" | "blank";

export type PageScope = "any" | "monthly" | "weekly";
export type TextStyle = "normal" | "bold" | "italic" | "bold_italic";
export type FontStyle = "normal" | "italic";
export type FontWeightName =
  | "thin"
  | "extralight"
  | "light"
  | "regular"
  | "medium"
  | "semibold"
  | "bold"
  | "extrabold"
  | "black";
export type FontWeight = FontWeightName | number; // 100..900

export type BorderLineStyle = "none" | "solid" | "dashed" | "dotted";
export type BorderShorthand = "none" | "thin" | "thick" | "dotted" | "dashed";

export interface BorderEdgeObjectConfig {
  style?: BorderLineStyle;
  weight?: MarginValue | "thin" | "thick"; // pt/mm or "thin"/"thick"
  color?: string; // hex or theme token
}

export type BorderEdgeConfig = BorderShorthand | BorderEdgeObjectConfig;

export interface ResolvedBorderEdge {
  style: BorderLineStyle;
  weight_pt: number;
  color: string | null;
}

export interface ResolvedBorder {
  top: ResolvedBorderEdge;
  right: ResolvedBorderEdge;
  bottom: ResolvedBorderEdge;
  left: ResolvedBorderEdge;
}

export type BorderConfig =
  | BorderEdgeConfig
  | {
      top?: BorderEdgeConfig;
      right?: BorderEdgeConfig;
      bottom?: BorderEdgeConfig;
      left?: BorderEdgeConfig;
    };
export type TableFill =
  | "months"
  | "month_matrix"
  | "weekdays"
  | "calendar_legend";

export type MatrixSliceConfig = string | [number, number, number, number];

export interface MatrixDayCellConfig extends CellConfig {
  highlight_week?: boolean; // shade days belonging to the current week (when inside repeat: weekly)
  shade_weekends?: boolean; // shade weekend days with theme.weekend_tint
}

export interface MarginsMm {
  top: number;
  bottom: number;
  inner: number;
  outer: number;
}

export interface ResolvedMargin {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type MarginValue = number | string; // number = mm, or "2mm" / "1.5pt"
export type MarginConfig =
  | MarginValue
  | {
      top?: MarginValue;
      right?: MarginValue;
      bottom?: MarginValue;
      left?: MarginValue;
      x?: MarginValue;
      y?: MarginValue;
      inner?: MarginValue;
      outer?: MarginValue;
    };

export interface PaperConfig {
  preset: PaperPreset;
  width_mm: number;
  height_mm: number;
  margins_mm: MarginsMm;
  page_mode: PageMode;
}

export interface GridConfig {
  style: GridStyle;
  spacing_mm: number;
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

export interface CalendarEventConfig {
  date: string; // YYYY-MM-DD
  label: string;
  color?: string;
  bg_color?: string;
  text_color?: string;
  calendar_name?: string;
}

export interface CalendarLegendConfig {
  name: string;
  bg_color: string;
  text_color: string;
}

export interface CalendarIcsSourceConfig {
  name: string;
  url: string;
  bg_color: string;
}

export interface CalendarConfig {
  year: number;
  start_date?: string;
  end_date?: string;
  week_start: WeekStart;
  month_names: string[];
  month_short_names: string[];
  day_short_names: string[]; // 0=Sun .. 6=Sat
  weekend_days: number[]; // 0=Sun .. 6=Sat
  events: CalendarEventConfig[];
  calendars: CalendarLegendConfig[];
  ics: CalendarIcsSourceConfig[];
}

export interface TextItemConfig {
  text: string;
  x_align?: number; // [0, 1]
  y_align?: number; // [0, 1]
  margin?: MarginConfig;
  text_color?: string; // hex or theme key ("ink"|"muted"|"accent"|"saturday_accent")
  text_style?: TextStyle; // shorthand for font_weight + font_style
  font_weight?: FontWeight; // "regular" | "medium" | "semibold" | "bold" | 100..900
  font_style?: FontStyle; // "normal" | "italic"
  font_size?: number; // pt
  rotate?: number; // degrees
  bg_color?: string; // pill background hex
  dot_color?: string; // leading circular color blob hex (e.g. calendar legend)
  badge?: boolean; // when true on a calendar day row, renders .ics circular pie badge behind text
  link_to?: string; // "overview" | "month" | "weeks" | custom anchor
  opacity?: number; // [0, 1]
}

export type ShapeKind = "square" | "circle";

export interface ShapeItemConfig {
  kind: ShapeKind;
  size?: MarginValue; // e.g. "2.5mm" or 2.5 (default 2.5mm)
  width?: MarginValue;
  height?: MarginValue;
  fill?: string; // hex, theme token, or "none"
  stroke?: string; // hex, theme token, or "none"
  stroke_width?: MarginValue; // e.g. "0.5pt" (default 0.5pt)
  radius?: MarginValue; // corner radius for square (default 0pt)
  x_align?: number; // [0, 1]
  y_align?: number; // [0, 1]
  margin?: MarginConfig;
}

export type CellChildConfig =
  | TextItemConfig
  | { shape: ShapeItemConfig }
  | { table: TableConfig };

export interface CellConfig {
  bg_color?: string;
  pattern?: GridStyle;
  spacing_mm?: number;
  border?: BorderConfig;

  margin?: MarginConfig;
  x_align?: number;
  y_align?: number;
  text_color?: string;
  text_style?: TextStyle;
  font_weight?: FontWeight;
  font_style?: FontStyle;
  font_size?: number;
  rotate?: number;

  // Content shorthands (all compile into children[])
  text?: string;
  link_to?: string; // optional GoodNotes link when using `text:` shorthand
  texts?: TextItemConfig[];
  shape?: ShapeItemConfig;
  shapes?: ShapeItemConfig[];
  table?: TableConfig;
  children?: CellChildConfig[];

  // Direct table shorthands (lets a page or cell act as a table without extra nesting)
  fill?: TableFill;
  rows?: TableRowsConfig;
  columns?: TableColumnsConfig;
  slice?: MatrixSliceConfig;
  chars?: number;
  day_cell?: MatrixDayCellConfig;
  month_cell?: CellConfig;
}

export interface TableRowObjectConfig extends CellConfig {
  name?: string;
  height?: number | string; // number (fr weight) or "9mm" / "1fr"
  cells?: Record<string, CellConfig>; // optional row-first cell overrides by column name/index
}

export type TableRowsConfig =
  | "days_of_month"
  | "days_of_week"
  | number
  | Array<string | TableRowObjectConfig>
  | Record<string, TableRowObjectConfig | null>;

export interface TableColumnObjectConfig {
  name?: string;
  width?: number | string; // number (fr weight) or "12mm" / "2fr"
  border?: BorderConfig;
  bg_color?: string;
  pattern?: GridStyle;
  spacing_mm?: number;
  margin?: MarginConfig;
  x_align?: number;
  y_align?: number;
  text_color?: string;
  text_style?: TextStyle;
  font_weight?: FontWeight;
  font_style?: FontStyle;
  font_size?: number;
  rotate?: number;
  text?: string;
  texts?: TextItemConfig[];
  shape?: ShapeItemConfig;
  shapes?: ShapeItemConfig[];
  table?: TableConfig; // optional nested table inside every cell of this column
  children?: CellChildConfig[];
  columns?: TableColumnsConfig; // recursive nested column groups
  rows?: Record<string, CellConfig>; // Ergogen-style column -> row cell overrides!
}

export type TableColumnEntryConfig = string | TableColumnObjectConfig;

export type TableColumnsConfig =
  | "days_of_week"
  | number
  | TableColumnEntryConfig[]
  | Record<string, TableColumnObjectConfig | null>;

export interface TableConfig {
  // Sizing & placement inside parent Cell
  width?: string; // "100%" (default) or "32mm"
  height?: string; // "100%" (default) or "24mm"
  x_align?: number; // [0, 1]
  y_align?: number; // [0, 1]
  margin?: MarginConfig;

  // Inherited defaults for cells
  bg_color?: string;
  pattern?: GridStyle;
  spacing_mm?: number;
  border?: BorderConfig;
  text_color?: string;
  text_style?: TextStyle;
  font_weight?: FontWeight;
  font_style?: FontStyle;
  font_size?: number;
  rotate?: number;
  text?: string;
  shape?: ShapeItemConfig;

  // Optional calendar data filler (populates cells of this table)
  fill?: TableFill;
  slice?: MatrixSliceConfig; // NumPy-style 2D slice: ":, 0:4" or [rowStart, rowEnd, colStart, colEnd]
  chars?: number; // for fill: weekdays (1, 2, or 3 letters)
  day_cell?: MatrixDayCellConfig; // for fill: month_matrix
  month_cell?: CellConfig; // for fill: months (reusable cell/table per month, e.g. *mini_cal)

  // Explicit rows & columns
  rows?: TableRowsConfig;
  columns?: TableColumnsConfig;
}

export interface PageTemplateConfig {
  name?: string;
  count?: number;
  page?: CellConfig;
  left?: CellConfig;
  right?: CellConfig;
}

export interface WeeklyLoopEntryConfig extends PageTemplateConfig {
  repeat: "weekly";
}

export interface MonthlyLoopEntryConfig extends PageTemplateConfig {
  repeat: "monthly";
  items?: Array<PageTemplateConfig | WeeklyLoopEntryConfig>;
}

export type PageEntryConfig =
  | PageTemplateConfig
  | MonthlyLoopEntryConfig
  | WeeklyLoopEntryConfig;

export interface JournalConfig {
  calendar: CalendarConfig;
  paper: PaperConfig;
  grid: GridConfig;
  theme: ThemeConfig;
  goodnotes: GoodNotesConfig;
  components?: Record<string, unknown>; // optional reusable YAML anchor definitions
  pages: PageEntryConfig[];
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
  "slim-tall": {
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
  grid_line: "#C9C4BA",
  rule_line: "#B0AAA0",
  surface: "#FFFFFF",
  weekend_tint: "#F7F5F0",
};

export const FILL_SCOPE: Record<TableFill, PageScope> = {
  months: "any",
  month_matrix: "monthly",
  weekdays: "any",
  calendar_legend: "any",
};

export const ALLOWED_TOKENS: Record<PageScope, Set<string>> = {
  any: new Set(["year", "date_range", "page_index", "page_total"]),
  monthly: new Set([
    "year",
    "date_range",
    "page_index",
    "page_total",
    "month_name",
    "month_short",
    "day",
    "weekday",
    "weekday_upper",
    "events",
  ]),
  weekly: new Set([
    "year",
    "date_range",
    "page_index",
    "page_total",
    "month_name",
    "month_short",
    "week_range",
    "iso_week",
    "week_num",
    "week_of_month",
    "day",
    "weekday",
    "weekday_upper",
    "events",
  ]),
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const TRACK_RE = /^(\d+(?:\.\d+)?)(mm|fr)$/;
const DIM_RE = /^(\d+(?:\.\d+)?)(mm|%)$/;
const LEN_RE = /^(\d+(?:\.\d+)?)(mm|pt)$/;
const TOKEN_RE = /\{\{([a-zA-Z0-9_]+)\}\}/g;
const VALID_GRID_STYLES = new Set<GridStyle>(["square", "dot", "lined", "blank"]);
const VALID_BORDER_LINE_STYLES = new Set<BorderLineStyle>(["none", "solid", "dashed", "dotted"]);
const VALID_BORDER_SHORTHANDS = new Set<BorderShorthand>(["none", "thin", "thick", "dotted", "dashed"]);
const VALID_TEXT_STYLES = new Set<TextStyle>(["normal", "bold", "italic", "bold_italic"]);
const VALID_FONT_STYLES = new Set<FontStyle>(["normal", "italic"]);
const VALID_FONT_WEIGHT_NAMES = new Set<FontWeightName>([
  "thin",
  "extralight",
  "light",
  "regular",
  "medium",
  "semibold",
  "bold",
  "extrabold",
  "black",
]);
const VALID_FILLS = new Set<TableFill>([
  "months",
  "month_matrix",
  "weekdays",
  "calendar_legend",
]);
const THEME_COLOR_KEYS = new Set<keyof ThemeConfig>([
  "ink",
  "muted",
  "accent",
  "saturday_accent",
  "grid_line",
  "rule_line",
  "surface",
  "weekend_tint",
]);

export function parseMatrixSlice(
  raw: MatrixSliceConfig | undefined,
  fieldPath: string,
): { rowStart: number; rowEnd: number; colStart: number; colEnd: number } {
  if (raw === undefined) {
    return { rowStart: 0, rowEnd: 6, colStart: 0, colEnd: 7 };
  }
  const parseAxis = (part: string, max: number, label: string): [number, number] => {
    const clean = part.trim();
    if (clean === ":" || clean === "") return [0, max];
    const pieces = clean.split(":");
    if (pieces.length !== 2) {
      throw new Error(`${fieldPath} ${label} slice ("${clean}") must be ":" or "start:end".`);
    }
    const start = pieces[0]!.trim() === "" ? 0 : Number(pieces[0]!.trim());
    const end = pieces[1]!.trim() === "" ? max : Number(pieces[1]!.trim());
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > max || start >= end) {
      throw new Error(`${fieldPath} ${label} slice ("${clean}") out of bounds (0..${max}, start < end).`);
    }
    return [start, end];
  };

  if (typeof raw === "string") {
    const stripped = raw.trim().replace(/^\[/, "").replace(/\]$/, "");
    const parts = stripped.split(",");
    if (parts.length !== 2) {
      throw new Error(`${fieldPath} ("${raw}") must be a 2D slice like ":, 0:4" or "0:3, :".`);
    }
    const [rowStart, rowEnd] = parseAxis(parts[0]!, 6, "row");
    const [colStart, colEnd] = parseAxis(parts[1]!, 7, "column");
    return { rowStart, rowEnd, colStart, colEnd };
  }

  if (Array.isArray(raw) && raw.length === 4) {
    const [rowStart, rowEnd, colStart, colEnd] = raw;
    if (
      !Number.isInteger(rowStart) ||
      !Number.isInteger(rowEnd) ||
      !Number.isInteger(colStart) ||
      !Number.isInteger(colEnd) ||
      rowStart < 0 ||
      rowEnd > 6 ||
      rowStart >= rowEnd ||
      colStart < 0 ||
      colEnd > 7 ||
      colStart >= colEnd
    ) {
      throw new Error(`${fieldPath} tuple must be [rowStart, rowEnd (<=6), colStart, colEnd (<=7)].`);
    }
    return { rowStart, rowEnd, colStart, colEnd };
  }

  throw new Error(`${fieldPath} must be a 2D slice string (e.g. ":, 0:4") or [rowStart, rowEnd, colStart, colEnd].`);
}

export function parseTrack(
  raw: number | string | undefined,
  fieldPath: string,
  defaultVal: { value: number; unit: "mm" | "fr" } = { value: 1, unit: "fr" },
): { value: number; unit: "mm" | "fr" } {
  if (raw === undefined) return defaultVal;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) {
      throw new Error(`${fieldPath} must be a positive number.`);
    }
    return { value: raw, unit: "fr" };
  }
  const m = TRACK_RE.exec(raw.trim());
  if (!m) {
    throw new Error(`${fieldPath} ("${raw}") must be a number or "<number>mm" / "<number>fr".`);
  }
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${fieldPath} ("${raw}") must be greater than 0.`);
  }
  return { value, unit: m[2] as "mm" | "fr" };
}

export function parseDim(
  raw: string | undefined,
  fieldPath: string,
): { value: number; unit: "pct" | "mm" } {
  if (raw === undefined) return { value: 100, unit: "pct" };
  const m = DIM_RE.exec(raw.trim());
  if (!m) {
    throw new Error(`${fieldPath} ("${raw}") must be "<number>mm" or "<number>%".`);
  }
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${fieldPath} ("${raw}") must be greater than 0.`);
  }
  return { value, unit: m[2] === "%" ? "pct" : "mm" };
}

export function parseLengthMm(raw: MarginValue, fieldPath: string): number {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) {
      throw new Error(`${fieldPath} must be a non-negative number.`);
    }
    return raw;
  }
  const trimmed = raw.trim();
  if (trimmed === "0") return 0;
  const m = LEN_RE.exec(trimmed);
  if (!m) {
    throw new Error(`${fieldPath} ("${raw}") must be a number (mm) or "<number>mm" / "<number>pt".`);
  }
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${fieldPath} ("${raw}") must be >= 0.`);
  }
  return m[2] === "pt" ? (value * 25.4) / 72 : value;
}

export function resolveMarginConfig(
  raw: MarginConfig | undefined,
  fieldPath: string,
  side: "left" | "right" = "right",
  fallback: ResolvedMargin = { top: 0, right: 0, bottom: 0, left: 0 },
): ResolvedMargin {
  if (raw === undefined) return { ...fallback };
  if (typeof raw === "number" || typeof raw === "string") {
    const v = parseLengthMm(raw, fieldPath);
    return { top: v, right: v, bottom: v, left: v };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`${fieldPath} must be a number, length string, or margin object.`);
  }
  const x = raw.x !== undefined ? parseLengthMm(raw.x, `${fieldPath}.x`) : undefined;
  const y = raw.y !== undefined ? parseLengthMm(raw.y, `${fieldPath}.y`) : undefined;
  const inner = raw.inner !== undefined ? parseLengthMm(raw.inner, `${fieldPath}.inner`) : undefined;
  const outer = raw.outer !== undefined ? parseLengthMm(raw.outer, `${fieldPath}.outer`) : undefined;

  const sideLeft = side === "right" ? inner : outer;
  const sideRight = side === "right" ? outer : inner;

  return {
    top: raw.top !== undefined ? parseLengthMm(raw.top, `${fieldPath}.top`) : (y ?? fallback.top),
    bottom: raw.bottom !== undefined ? parseLengthMm(raw.bottom, `${fieldPath}.bottom`) : (y ?? fallback.bottom),
    left: raw.left !== undefined ? parseLengthMm(raw.left, `${fieldPath}.left`) : (sideLeft ?? x ?? fallback.left),
    right: raw.right !== undefined ? parseLengthMm(raw.right, `${fieldPath}.right`) : (sideRight ?? x ?? fallback.right),
  };
}

export const NO_BORDER_EDGE: ResolvedBorderEdge = { style: "none", weight_pt: 0, color: null };
export const THIN_BORDER_EDGE: ResolvedBorderEdge = { style: "solid", weight_pt: 0.35, color: null };
export const THICK_BORDER_EDGE: ResolvedBorderEdge = { style: "solid", weight_pt: 0.9, color: null };

export function parseWeightPt(raw: MarginValue | "thin" | "thick", fieldPath: string): number {
  if (raw === "thin") return 0.35;
  if (raw === "thick") return 0.9;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) throw new Error(`${fieldPath} must be >= 0.`);
    return raw; // plain number on weight is pt
  }
  const mm = parseLengthMm(raw, fieldPath);
  return (mm * 72) / 25.4;
}

export function resolveBorderEdge(
  raw: BorderEdgeConfig | undefined,
  fieldPath: string,
  theme?: ThemeConfig,
  fallback: ResolvedBorderEdge = NO_BORDER_EDGE,
): ResolvedBorderEdge {
  if (raw === undefined) return { ...fallback };
  if (typeof raw === "string") {
    if (!VALID_BORDER_SHORTHANDS.has(raw as BorderShorthand)) {
      throw new Error(`${fieldPath} ("${raw}") must be one of: none, thin, thick, dotted, dashed.`);
    }
    if (raw === "none") return { style: "none", weight_pt: 0, color: null };
    if (raw === "thin") return { style: "solid", weight_pt: 0.35, color: null };
    if (raw === "thick") return { style: "solid", weight_pt: 0.9, color: theme?.ink ?? null };
    if (raw === "dotted") return { style: "dotted", weight_pt: 0.35, color: null };
    return { style: "dashed", weight_pt: 0.4, color: null };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`${fieldPath} must be a border shorthand or { style, weight, color }.`);
  }
  const style: BorderLineStyle = raw.style ?? (raw.weight !== undefined ? "solid" : fallback.style);
  if (!VALID_BORDER_LINE_STYLES.has(style)) {
    throw new Error(`${fieldPath}.style ("${String(style)}") must be none, solid, dashed, or dotted.`);
  }
  const weight_pt =
    raw.weight !== undefined
      ? parseWeightPt(raw.weight, `${fieldPath}.weight`)
      : style === "none"
        ? 0
        : fallback.weight_pt > 0
          ? fallback.weight_pt
          : 0.35;
  const color =
    raw.color !== undefined
      ? (theme ? (resolveColor(raw.color, theme, `${fieldPath}.color`) ?? null) : raw.color)
      : weight_pt >= 0.7
        ? (theme?.ink ?? null)
        : null;
  return { style, weight_pt, color };
}

export function resolveBorderConfig(
  raw: BorderConfig | undefined,
  fieldPath: string,
  fallback: ResolvedBorder = {
    top: { ...NO_BORDER_EDGE },
    right: { ...NO_BORDER_EDGE },
    bottom: { ...NO_BORDER_EDGE },
    left: { ...NO_BORDER_EDGE },
  },
  theme?: ThemeConfig,
): ResolvedBorder {
  if (raw === undefined) {
    return {
      top: { ...fallback.top },
      right: { ...fallback.right },
      bottom: { ...fallback.bottom },
      left: { ...fallback.left },
    };
  }
  if (typeof raw === "string" || ("style" in raw || "weight" in raw || "color" in raw)) {
    const edge = resolveBorderEdge(raw as BorderEdgeConfig, fieldPath, theme);
    return { top: { ...edge }, right: { ...edge }, bottom: { ...edge }, left: { ...edge } };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`${fieldPath} must be a border style/object or { top, right, bottom, left }.`);
  }
  const rec = raw as {
    top?: BorderEdgeConfig;
    right?: BorderEdgeConfig;
    bottom?: BorderEdgeConfig;
    left?: BorderEdgeConfig;
  };
  return {
    top: resolveBorderEdge(rec.top, `${fieldPath}.top`, theme, fallback.top),
    right: resolveBorderEdge(rec.right, `${fieldPath}.right`, theme, fallback.right),
    bottom: resolveBorderEdge(rec.bottom, `${fieldPath}.bottom`, theme, fallback.bottom),
    left: resolveBorderEdge(rec.left, `${fieldPath}.left`, theme, fallback.left),
  };
}

export function validateFontWeight(weight: FontWeight | undefined, fieldPath: string): void {
  if (weight === undefined) return;
  if (typeof weight === "number") {
    if (!Number.isFinite(weight) || weight < 100 || weight > 900) {
      throw new Error(`${fieldPath} must be between 100 and 900 (or a weight name like "regular", "medium", "bold").`);
    }
    return;
  }
  if (!VALID_FONT_WEIGHT_NAMES.has(weight)) {
    throw new Error(
      `${fieldPath} ("${String(weight)}") must be one of: ${[...VALID_FONT_WEIGHT_NAMES].join(", ")} or 100..900.`,
    );
  }
}

export function validateFontStyle(style: FontStyle | undefined, fieldPath: string): void {
  if (style === undefined) return;
  if (!VALID_FONT_STYLES.has(style)) {
    throw new Error(`${fieldPath} ("${String(style)}") must be "normal" or "italic".`);
  }
}

export function validateAlign(value: number | undefined, fieldPath: string): void {
  if (value === undefined) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${fieldPath} must be a number in [0, 1] (0 = start/left/top, 1 = end/right/bottom).`);
  }
}

export function resolveColor(
  value: string | undefined,
  theme: ThemeConfig,
  fieldPath: string,
): string | undefined {
  if (value === undefined) return undefined;
  if (THEME_COLOR_KEYS.has(value as keyof ThemeConfig)) {
    return theme[value as keyof ThemeConfig];
  }
  if (!HEX_COLOR_RE.test(value)) {
    throw new Error(
      `${fieldPath} ("${value}") must be a 6-digit hex color (e.g. #B84A39) or theme token (ink, muted, accent, saturday_accent).`,
    );
  }
  return value;
}

function validateHex(value: string, fieldPath: string): void {
  if (!HEX_COLOR_RE.test(value)) {
    throw new Error(`${fieldPath} ("${value}") must be a 6-digit hex color like #B84A39.`);
  }
}

function assertNotReservedDayColor(hex: string, theme: ThemeConfig, fieldPath: string): void {
  const norm = hex.toUpperCase();
  const reserved = new Map<string, string>([
    [theme.ink.toUpperCase(), "weekday ink"],
    [theme.saturday_accent.toUpperCase(), "Saturday accent"],
    [theme.accent.toUpperCase(), "Sunday accent"],
  ]);
  const hit = reserved.get(norm);
  if (hit) {
    throw new Error(
      `${fieldPath} ("${hex}") cannot use reserved day font color (${hit}). Pick a lighter pastel background color instead.`,
    );
  }
}

function validateTokens(text: string | undefined, scope: PageScope, fieldPath: string): void {
  if (!text) return;
  const allowed = ALLOWED_TOKENS[scope];
  for (const match of text.matchAll(TOKEN_RE)) {
    const token = match[1] ?? "";
    if (!allowed.has(token)) {
      throw new Error(
        `Invalid token "{{${token}}}" in ${fieldPath} (scope "${scope}"). Allowed: ${[...allowed].join(", ")}.`,
      );
    }
  }
}

function validateIsoDate(value: string, fieldName: string): Date {
  if (!ISO_DATE_RE.test(value)) {
    throw new Error(`Invalid ${fieldName}: "${value}". Expected YYYY-MM-DD.`);
  }
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new Error(`Invalid calendar date for ${fieldName}: "${value}".`);
  }
  return dt;
}

function validateShapeItem(
  item: ShapeItemConfig,
  theme: ThemeConfig,
  fieldPath: string,
): void {
  if (typeof item !== "object" || item === null) {
    throw new Error(`${fieldPath} must be a shape object.`);
  }
  if (item.kind !== "square" && item.kind !== "circle") {
    throw new Error(`${fieldPath}.kind ("${String(item.kind)}") must be "square" or "circle".`);
  }
  if (item.size !== undefined) parseLengthMm(item.size, `${fieldPath}.size`);
  if (item.width !== undefined) parseLengthMm(item.width, `${fieldPath}.width`);
  if (item.height !== undefined) parseLengthMm(item.height, `${fieldPath}.height`);
  if (item.fill !== undefined && item.fill !== "none") resolveColor(item.fill, theme, `${fieldPath}.fill`);
  if (item.stroke !== undefined && item.stroke !== "none") resolveColor(item.stroke, theme, `${fieldPath}.stroke`);
  if (item.stroke_width !== undefined) parseLengthMm(item.stroke_width, `${fieldPath}.stroke_width`);
  if (item.radius !== undefined) parseLengthMm(item.radius, `${fieldPath}.radius`);
  validateAlign(item.x_align, `${fieldPath}.x_align`);
  validateAlign(item.y_align, `${fieldPath}.y_align`);
  if (item.margin !== undefined) resolveMarginConfig(item.margin, `${fieldPath}.margin`);
}

function validateTextItem(
  item: TextItemConfig,
  scope: PageScope,
  theme: ThemeConfig,
  fieldPath: string,
): void {
  if (typeof item !== "object" || item === null || typeof item.text !== "string") {
    throw new Error(`${fieldPath}.text must be a string.`);
  }
  validateTokens(item.text, scope, `${fieldPath}.text`);
  validateAlign(item.x_align, `${fieldPath}.x_align`);
  validateAlign(item.y_align, `${fieldPath}.y_align`);
  if (item.margin !== undefined) resolveMarginConfig(item.margin, `${fieldPath}.margin`);
  if (item.text_color !== undefined) resolveColor(item.text_color, theme, `${fieldPath}.text_color`);
  if (item.bg_color !== undefined) resolveColor(item.bg_color, theme, `${fieldPath}.bg_color`);
  if (item.dot_color !== undefined) resolveColor(item.dot_color, theme, `${fieldPath}.dot_color`);
  if (item.text_style !== undefined && !VALID_TEXT_STYLES.has(item.text_style)) {
    throw new Error(`${fieldPath}.text_style ("${String(item.text_style)}") must be normal, bold, italic, or bold_italic.`);
  }
  validateFontWeight(item.font_weight, `${fieldPath}.font_weight`);
  validateFontStyle(item.font_style, `${fieldPath}.font_style`);
  if (item.font_size !== undefined && (typeof item.font_size !== "number" || item.font_size <= 0)) {
    throw new Error(`${fieldPath}.font_size must be a positive number.`);
  }
  if (item.rotate !== undefined && (typeof item.rotate !== "number" || !Number.isFinite(item.rotate))) {
    throw new Error(`${fieldPath}.rotate must be a finite number (degrees).`);
  }
  if (item.opacity !== undefined && (typeof item.opacity !== "number" || item.opacity < 0 || item.opacity > 1)) {
    throw new Error(`${fieldPath}.opacity must be in [0, 1].`);
  }
}

function validateColumns(
  cols: TableColumnsConfig,
  scope: PageScope,
  theme: ThemeConfig,
  fieldPath: string,
  depth = 1,
): void {
  if (depth > 6) {
    throw new Error(`${fieldPath} exceeds maximum column nesting depth (6).`);
  }
  if (cols === "days_of_week") return;
  if (typeof cols === "number") {
    if (!Number.isInteger(cols) || cols < 1 || cols > 40) {
      throw new Error(`${fieldPath} must be an integer between 1 and 40.`);
    }
    return;
  }

  const validateColObj = (c: TableColumnObjectConfig, p: string): void => {
    if (c.name !== undefined) validateTokens(c.name, scope, `${p}.name`);
    if (c.width !== undefined) parseTrack(c.width, `${p}.width`);
    if (c.border !== undefined) resolveBorderConfig(c.border, `${p}.border`, undefined, theme);
    if (c.bg_color !== undefined) resolveColor(c.bg_color, theme, `${p}.bg_color`);
    if (c.pattern !== undefined && !VALID_GRID_STYLES.has(c.pattern)) {
      throw new Error(`${p}.pattern ("${String(c.pattern)}") must be square, dot, lined, or blank.`);
    }
    if (c.margin !== undefined) resolveMarginConfig(c.margin, `${p}.margin`);
    validateAlign(c.x_align, `${p}.x_align`);
    validateAlign(c.y_align, `${p}.y_align`);
    if (c.text_color !== undefined) resolveColor(c.text_color, theme, `${p}.text_color`);
    if (c.text_style !== undefined && !VALID_TEXT_STYLES.has(c.text_style)) {
      throw new Error(`${p}.text_style must be normal, bold, italic, or bold_italic.`);
    }
    validateFontWeight(c.font_weight, `${p}.font_weight`);
    validateFontStyle(c.font_style, `${p}.font_style`);
    if (c.font_size !== undefined && (typeof c.font_size !== "number" || c.font_size <= 0)) {
      throw new Error(`${p}.font_size must be positive.`);
    }
    if (c.text !== undefined) validateTokens(c.text, scope, `${p}.text`);
    if (c.texts !== undefined) {
      if (!Array.isArray(c.texts)) throw new Error(`${p}.texts must be an array.`);
      c.texts.forEach((t, i) => validateTextItem(t, scope, theme, `${p}.texts[${i}]`));
    }
    if (c.shape !== undefined) validateShapeItem(c.shape, theme, `${p}.shape`);
    if (c.shapes !== undefined) {
      if (!Array.isArray(c.shapes)) throw new Error(`${p}.shapes must be an array.`);
      c.shapes.forEach((s, i) => validateShapeItem(s, theme, `${p}.shapes[${i}]`));
    }
    if (c.table !== undefined) {
      validateTable(c.table, scope, theme, `${p}.table`, depth + 1);
    }
    if (c.children !== undefined) {
      if (!Array.isArray(c.children)) throw new Error(`${p}.children must be an array.`);
      c.children.forEach((ch, i) => {
        if (typeof ch !== "object" || ch === null) {
          throw new Error(`${p}.children[${i}] must be a text item, { shape: ... }, or { table: ... }.`);
        }
        if ("table" in ch && ch.table !== undefined) {
          validateTable(ch.table, scope, theme, `${p}.children[${i}].table`, depth + 1);
        } else if ("shape" in ch && ch.shape !== undefined) {
          validateShapeItem(ch.shape, theme, `${p}.children[${i}].shape`);
        } else {
          validateTextItem(ch as TextItemConfig, scope, theme, `${p}.children[${i}]`);
        }
      });
    }
    if (c.columns !== undefined) {
      validateColumns(c.columns, scope, theme, `${p}.columns`, depth + 1);
    }
    if (c.rows !== undefined) {
      if (typeof c.rows !== "object" || c.rows === null || Array.isArray(c.rows)) {
        throw new Error(`${p}.rows must be a map of row keys to cell overrides.`);
      }
      for (const [rowKey, cellOverride] of Object.entries(c.rows)) {
        if (cellOverride) {
          validateCell(cellOverride, scope, theme, `${p}.rows["${rowKey}"]`, depth + 1);
        }
      }
    }
  };

  if (Array.isArray(cols)) {
    if (cols.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    cols.forEach((entry, idx) => {
      if (typeof entry === "string") {
        validateTokens(entry, scope, `${fieldPath}[${idx}]`);
      } else if (typeof entry === "object" && entry !== null) {
        validateColObj(entry, `${fieldPath}[${idx}]`);
      } else {
        throw new Error(`${fieldPath}[${idx}] must be a string or column object.`);
      }
    });
    return;
  }

  if (typeof cols === "object" && cols !== null) {
    const entries = Object.entries(cols);
    if (entries.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    for (const [key, val] of entries) {
      validateTokens(key, scope, `${fieldPath}["${key}"]`);
      if (val !== null && val !== undefined) {
        validateColObj(val, `${fieldPath}["${key}"]`);
      }
    }
    return;
  }

  throw new Error(`${fieldPath} must be "days_of_week", a positive integer, a list, or an Ergogen column map.`);
}

function validateRows(
  rows: TableRowsConfig,
  scope: PageScope,
  theme: ThemeConfig,
  fieldPath: string,
  depth: number,
): void {
  if (rows === "days_of_month") {
    if (scope !== "monthly" && scope !== "weekly") {
      throw new Error(`${fieldPath} = "days_of_month" requires monthly or weekly scope.`);
    }
    return;
  }
  if (rows === "days_of_week") {
    if (scope !== "weekly") {
      throw new Error(`${fieldPath} = "days_of_week" requires weekly scope.`);
    }
    return;
  }
  if (typeof rows === "number") {
    if (!Number.isInteger(rows) || rows < 1 || rows > 100) {
      throw new Error(`${fieldPath} must be an integer between 1 and 100.`);
    }
    return;
  }

  const validateRowObj = (r: TableRowObjectConfig, p: string): void => {
    if (r.name !== undefined) validateTokens(r.name, scope, `${p}.name`);
    if (r.height !== undefined) parseTrack(r.height, `${p}.height`);
    validateCell(r, scope, theme, p, depth + 1);
    if (r.cells !== undefined) {
      if (typeof r.cells !== "object" || r.cells === null || Array.isArray(r.cells)) {
        throw new Error(`${p}.cells must be a map of column keys to cell configs.`);
      }
      for (const [colKey, cellCfg] of Object.entries(r.cells)) {
        validateCell(cellCfg, scope, theme, `${p}.cells["${colKey}"]`, depth + 1);
      }
    }
  };

  if (Array.isArray(rows)) {
    if (rows.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    rows.forEach((entry, idx) => {
      if (typeof entry === "string") {
        validateTokens(entry, scope, `${fieldPath}[${idx}]`);
      } else if (typeof entry === "object" && entry !== null) {
        validateRowObj(entry, `${fieldPath}[${idx}]`);
      } else {
        throw new Error(`${fieldPath}[${idx}] must be a string or row object.`);
      }
    });
    return;
  }

  if (typeof rows === "object" && rows !== null) {
    const entries = Object.entries(rows);
    if (entries.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    for (const [key, val] of entries) {
      if (key === "days_of_month" && scope !== "monthly" && scope !== "weekly") {
        throw new Error(`${fieldPath}.days_of_month requires monthly or weekly scope.`);
      }
      if (key === "days_of_week" && scope !== "weekly") {
        throw new Error(`${fieldPath}.days_of_week requires weekly scope.`);
      }
      validateTokens(key, scope, `${fieldPath}["${key}"]`);
      if (val !== null && val !== undefined) {
        validateRowObj(val, `${fieldPath}["${key}"]`);
      }
    }
    return;
  }

  throw new Error(`${fieldPath} must be "days_of_month", "days_of_week", a positive integer, a list, or a map.`);
}

function validateTable(
  tbl: TableConfig,
  scope: PageScope,
  theme: ThemeConfig,
  fieldPath: string,
  depth = 1,
): void {
  if (depth > 8) {
    throw new Error(`${fieldPath} exceeds maximum table nesting depth (8).`);
  }
  if (tbl.width !== undefined) parseDim(tbl.width, `${fieldPath}.width`);
  if (tbl.height !== undefined) parseDim(tbl.height, `${fieldPath}.height`);
  validateAlign(tbl.x_align, `${fieldPath}.x_align`);
  validateAlign(tbl.y_align, `${fieldPath}.y_align`);
  if (tbl.margin !== undefined) resolveMarginConfig(tbl.margin, `${fieldPath}.margin`);
  if (tbl.bg_color !== undefined) resolveColor(tbl.bg_color, theme, `${fieldPath}.bg_color`);
  if (tbl.pattern !== undefined && !VALID_GRID_STYLES.has(tbl.pattern)) {
    throw new Error(`${fieldPath}.pattern ("${String(tbl.pattern)}") must be square, dot, lined, or blank.`);
  }
  if (tbl.spacing_mm !== undefined && (typeof tbl.spacing_mm !== "number" || tbl.spacing_mm <= 0)) {
    throw new Error(`${fieldPath}.spacing_mm must be > 0.`);
  }
  if (tbl.border !== undefined) resolveBorderConfig(tbl.border, `${fieldPath}.border`, undefined, theme);
  if (tbl.text_color !== undefined) resolveColor(tbl.text_color, theme, `${fieldPath}.text_color`);
  if (tbl.text_style !== undefined && !VALID_TEXT_STYLES.has(tbl.text_style)) {
    throw new Error(`${fieldPath}.text_style must be normal, bold, italic, or bold_italic.`);
  }
  validateFontWeight(tbl.font_weight, `${fieldPath}.font_weight`);
  validateFontStyle(tbl.font_style, `${fieldPath}.font_style`);
  if (tbl.font_size !== undefined && (typeof tbl.font_size !== "number" || tbl.font_size <= 0)) {
    throw new Error(`${fieldPath}.font_size must be positive.`);
  }
  if (tbl.text !== undefined) validateTokens(tbl.text, scope, `${fieldPath}.text`);
  if (tbl.shape !== undefined) validateShapeItem(tbl.shape, theme, `${fieldPath}.shape`);
  if (tbl.fill !== undefined) {
    if (!VALID_FILLS.has(tbl.fill)) {
      throw new Error(`${fieldPath}.fill ("${String(tbl.fill)}") must be one of: ${[...VALID_FILLS].join(", ")}.`);
    }
    const reqScope = FILL_SCOPE[tbl.fill];
    if (reqScope === "monthly" && scope === "any") {
      throw new Error(`${fieldPath}.fill "${tbl.fill}" can only be used inside repeat: monthly or repeat: weekly.`);
    }
    if (reqScope === "weekly" && scope !== "weekly") {
      throw new Error(`${fieldPath}.fill "${tbl.fill}" can only be used inside repeat: weekly.`);
    }
  }
  if (tbl.slice !== undefined) {
    parseMatrixSlice(tbl.slice, `${fieldPath}.slice`);
  }
  if (
    tbl.chars !== undefined &&
    (!Number.isInteger(tbl.chars) || tbl.chars < 1 || tbl.chars > 3)
  ) {
    throw new Error(`${fieldPath}.chars must be 1, 2, or 3.`);
  }
  if (tbl.day_cell !== undefined) {
    validateCell(tbl.day_cell, scope, theme, `${fieldPath}.day_cell`, depth + 1);
  }
  if (tbl.month_cell !== undefined) {
    // Each cell inside `fill: months` executes in monthly scope (with {{month_short}}, month_matrix, etc.)
    validateCell(tbl.month_cell, "monthly", theme, `${fieldPath}.month_cell`, depth + 1);
  }
  if (tbl.rows !== undefined) validateRows(tbl.rows, scope, theme, `${fieldPath}.rows`, depth);
  if (tbl.columns !== undefined) validateColumns(tbl.columns, scope, theme, `${fieldPath}.columns`, 1);
}

function validateCell(
  cell: CellConfig,
  scope: PageScope,
  theme: ThemeConfig,
  fieldPath: string,
  depth = 1,
): void {
  if (typeof cell !== "object" || cell === null || Array.isArray(cell)) {
    throw new Error(`${fieldPath} must be a cell object.`);
  }
  if (cell.bg_color !== undefined) resolveColor(cell.bg_color, theme, `${fieldPath}.bg_color`);
  if (cell.pattern !== undefined && !VALID_GRID_STYLES.has(cell.pattern)) {
    throw new Error(`${fieldPath}.pattern ("${String(cell.pattern)}") must be square, dot, lined, or blank.`);
  }
  if (cell.spacing_mm !== undefined && (typeof cell.spacing_mm !== "number" || cell.spacing_mm <= 0)) {
    throw new Error(`${fieldPath}.spacing_mm must be > 0.`);
  }
  if (cell.border !== undefined) resolveBorderConfig(cell.border, `${fieldPath}.border`, undefined, theme);
  if (cell.margin !== undefined) resolveMarginConfig(cell.margin, `${fieldPath}.margin`);
  validateAlign(cell.x_align, `${fieldPath}.x_align`);
  validateAlign(cell.y_align, `${fieldPath}.y_align`);
  if (cell.text_color !== undefined) resolveColor(cell.text_color, theme, `${fieldPath}.text_color`);
  if (cell.text_style !== undefined && !VALID_TEXT_STYLES.has(cell.text_style)) {
    throw new Error(`${fieldPath}.text_style must be normal, bold, italic, or bold_italic.`);
  }
  validateFontWeight(cell.font_weight, `${fieldPath}.font_weight`);
  validateFontStyle(cell.font_style, `${fieldPath}.font_style`);
  if (cell.font_size !== undefined && (typeof cell.font_size !== "number" || cell.font_size <= 0)) {
    throw new Error(`${fieldPath}.font_size must be positive.`);
  }
  if (cell.text !== undefined) validateTokens(cell.text, scope, `${fieldPath}.text`);
  if (cell.texts !== undefined) {
    if (!Array.isArray(cell.texts)) throw new Error(`${fieldPath}.texts must be an array.`);
    cell.texts.forEach((t, i) => validateTextItem(t, scope, theme, `${fieldPath}.texts[${i}]`));
  }
  if (cell.shape !== undefined) validateShapeItem(cell.shape, theme, `${fieldPath}.shape`);
  if (cell.shapes !== undefined) {
    if (!Array.isArray(cell.shapes)) throw new Error(`${fieldPath}.shapes must be an array.`);
    cell.shapes.forEach((s, i) => validateShapeItem(s, theme, `${fieldPath}.shapes[${i}]`));
  }
  if (cell.table !== undefined) {
    validateTable(cell.table, scope, theme, `${fieldPath}.table`, depth + 1);
  }
  if (cell.fill !== undefined || cell.rows !== undefined || cell.columns !== undefined) {
    validateTable(
      {
        fill: cell.fill,
        rows: cell.rows,
        columns: cell.columns,
        slice: cell.slice,
        chars: cell.chars,
        day_cell: cell.day_cell,
        month_cell: cell.month_cell,
      },
      scope,
      theme,
      fieldPath,
      depth + 1,
    );
  }
  if (cell.children !== undefined) {
    if (!Array.isArray(cell.children)) throw new Error(`${fieldPath}.children must be an array.`);
    cell.children.forEach((ch, i) => {
      if (typeof ch !== "object" || ch === null) {
        throw new Error(`${fieldPath}.children[${i}] must be a text item or { table: ... }.`);
      }
      if ("table" in ch && ch.table !== undefined) {
        validateTable(ch.table, scope, theme, `${fieldPath}.children[${i}].table`, depth + 1);
      } else if ("shape" in ch && ch.shape !== undefined) {
        validateShapeItem(ch.shape, theme, `${fieldPath}.children[${i}].shape`);
      } else {
        validateTextItem(ch as TextItemConfig, scope, theme, `${fieldPath}.children[${i}]`);
      }
    });
  }
}

function validatePageTemplate(
  tpl: PageTemplateConfig,
  scope: PageScope,
  theme: ThemeConfig,
  fieldPath: string,
): void {
  if (tpl.name !== undefined) validateTokens(tpl.name, scope, `${fieldPath}.name`);
  if (tpl.count !== undefined && (!Number.isInteger(tpl.count) || tpl.count < 1 || tpl.count > 200)) {
    throw new Error(`${fieldPath}.count must be an integer between 1 and 200.`);
  }

  const hasSingle = tpl.page !== undefined;
  const hasSpread = tpl.left !== undefined || tpl.right !== undefined;
  if (!hasSingle && !hasSpread) {
    throw new Error(`${fieldPath} must define either "page" or "left"/"right".`);
  }
  if (hasSingle && hasSpread) {
    throw new Error(`${fieldPath} cannot define both "page" and "left"/"right".`);
  }

  if (tpl.page !== undefined) validateCell(tpl.page, scope, theme, `${fieldPath}.page`);
  if (tpl.left !== undefined) validateCell(tpl.left, scope, theme, `${fieldPath}.left`);
  if (tpl.right !== undefined) validateCell(tpl.right, scope, theme, `${fieldPath}.right`);
}

function validatePages(pages: PageEntryConfig[], theme: ThemeConfig): void {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error("pages must be a non-empty array.");
  }

  pages.forEach((entry, idx) => {
    const p = `pages[${idx}]`;
    if ("repeat" in entry && entry.repeat === "monthly") {
      if (entry.items !== undefined) {
        if (!Array.isArray(entry.items) || entry.items.length === 0) {
          throw new Error(`${p}.items must be a non-empty array.`);
        }
        entry.items.forEach((sub, j) => {
          const sp = `${p}.items[${j}]`;
          if ("repeat" in sub && sub.repeat === "weekly") {
            validatePageTemplate(sub, "weekly", theme, sp);
          } else {
            validatePageTemplate(sub, "monthly", theme, sp);
          }
        });
      } else {
        validatePageTemplate(entry, "monthly", theme, p);
      }
    } else if ("repeat" in entry && entry.repeat === "weekly") {
      validatePageTemplate(entry, "weekly", theme, p);
    } else {
      validatePageTemplate(entry, "any", theme, p);
    }
  });
}

export function defaultPages(): PageEntryConfig[] {
  return [
    {
      name: "Cover",
      page: {
        texts: [
          { text: "{{year}}", x_align: 0, y_align: 0.32, font_size: 32, text_style: "bold", text_color: "accent" },
          { text: "Weekly Journal", x_align: 0, y_align: 0.44, font_size: 16, text_style: "bold", text_color: "ink" },
          { text: "Universal Tabular Edition", x_align: 0, y_align: 0.49, font_size: 8.5, text_color: "muted" },
        ],
      },
    },
    {
      name: "{{year}} Overview",
      page: {
        rows: [
          {
            height: "9mm",
            border: { bottom: "thin" },
            texts: [
              { text: "{{year}} Overview", x_align: 0, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 9.5, text_style: "bold" },
              { text: "Tap a month", x_align: 1, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 6.5, text_color: "muted" },
            ],
          },
          {
            height: "1fr",
            margin: { top: "3mm" },
            table: { fill: "months", columns: 3 },
          },
          {
            height: "5.5mm",
            border: { top: "thin" },
            table: { fill: "calendar_legend" },
          },
        ],
      },
    },
    {
      repeat: "monthly",
      items: [
        {
          name: "{{month_name}} {{year}} — Tracker",
          left: {
            rows: [
              {
                height: "9mm",
                border: { bottom: "thin" },
                texts: [
                  { text: "{{month_name}} {{year}}", x_align: 0, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 9.5, text_style: "bold" },
                  { text: "Overview", x_align: 0.78, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 6, text_color: "muted", link_to: "overview" },
                  { text: "Weeks →", x_align: 1, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 6, text_color: "accent", link_to: "weeks" },
                ],
              },
              {
                height: "1fr",
                margin: { top: "3mm" },
                table: {
                  rows: {
                    group_header: {
                      height: "5mm",
                      x_align: 0.5,
                      y_align: 0.3,
                      font_size: 5.5,
                      text_style: "bold",
                      border: { bottom: "thick" },
                    },
                    col_header: {
                      height: "17mm",
                      x_align: 0.5,
                      y_align: 0.9,
                      font_size: 5.4,
                      rotate: -90,
                      border: { bottom: "thin" },
                    },
                    days_of_month: {},
                  },
                  columns: {
                    day: {
                      width: "11mm",
                      text: "{{day}} {{weekday}}",
                      font_size: 5.6,
                      text_style: "bold",
                      border: { left: "none" },
                      rows: {
                        group_header: { border: { bottom: "none" } },
                        col_header: { text: "DAY", rotate: 0, x_align: 0, text_color: "muted", text_style: "bold" },
                      },
                    },
                    good_habits: {
                      border: { right: "thick" },
                      rows: { group_header: { text: "GOOD HABITS" } },
                      columns: {
                        sleep: { width: 2, rows: { col_header: { text: "Sleep", rotate: 0 } } },
                        exercise: { rows: { col_header: { text: "Exercise" } } },
                        read: { rows: { col_header: { text: "Read" } } },
                      },
                    },
                    bad_habits: {
                      rows: { group_header: { text: "BAD HABITS" } },
                      columns: {
                        late_night: { rows: { col_header: { text: "Late Night" } } },
                        scroll: { rows: { col_header: { text: "Scroll" } } },
                      },
                    },
                  },
                },
              },
            ],
          },
          right: {
            rows: [
              {
                height: "9mm",
                border: { bottom: "thin" },
                texts: [
                  { text: "{{month_name}} Focus", x_align: 0, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 9.5, text_style: "bold" },
                  { text: "Monthly Tracker", x_align: 1, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 6.5, text_color: "muted" },
                ],
              },
              {
                height: "5mm",
                margin: { top: "3mm" },
                text: "TOP PRIORITIES",
                x_align: 0,
                y_align: 0.8,
                font_size: 5.8,
                text_style: "bold",
                text_color: "muted",
              },
              {
                height: "34mm",
                table: {
                  rows: 4,
                  columns: 1,
                  border: { bottom: "thin" },
                  shape: {
                    kind: "square",
                    size: "2.5mm",
                    radius: "0.5pt",
                    stroke: "rule_line",
                    x_align: 0,
                    y_align: 0.5,
                  },
                },
              },
              {
                height: "5mm",
                margin: { top: "3mm" },
                text: "NOTES & REFLECTION",
                x_align: 0,
                y_align: 0.8,
                font_size: 5.8,
                text_style: "bold",
                text_color: "muted",
              },
              {
                height: "1fr",
                pattern: "square",
                border: "thin",
              },
            ],
          },
        },
        {
          repeat: "weekly",
          name: "W{{week_num}} ({{week_range}})",
          left: {
            rows: [
              {
                height: "9mm",
                border: { bottom: "thin" },
                texts: [
                  { text: "{{month_short}} {{year}} · {{week_range}}", x_align: 0, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 9.5, text_style: "bold", link_to: "month" },
                  { text: "W{{week_num}}", x_align: 1, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 6, text_style: "bold", text_color: "muted", bg_color: "#F7F5F0" },
                ],
              },
              {
                height: "1fr",
                margin: { top: "2mm" },
                table: {
                  rows: "days_of_week",
                  columns: {
                    date: {
                      width: "11.5mm",
                      border: { left: "none", right: "thin", bottom: "thin" },
                      texts: [
                        {
                          text: "{{day}}",
                          badge: true,
                          x_align: 0,
                          y_align: 0,
                          margin: { top: "0.8mm", left: "0.6mm" },
                          font_size: 9.5,
                          text_style: "bold",
                        },
                        {
                          text: "{{weekday_upper}}",
                          x_align: 0,
                          y_align: 0.55,
                          margin: { left: "0.6mm" },
                          font_size: 5.5,
                        },
                      ],
                    },
                    notes: {
                      width: "1fr",
                      border: { left: "none", bottom: "thin" },
                      children: [
                        {
                          table: {
                            margin: { left: "1.5mm", right: "0.5mm" },
                            rows: [{ border: { bottom: "dotted" } }, {}],
                          },
                        },
                        {
                          text: "{{events}}",
                          x_align: 1,
                          y_align: 0,
                          margin: { top: "0.7mm", right: "0.7mm" },
                          font_size: 5,
                        },
                      ],
                    },
                  },
                },
              },
            ],
          },
          right: {
            rows: [
              {
                height: "9mm",
                border: { bottom: "thin" },
                texts: [
                  { text: "Notes & Tasks", x_align: 0, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 9.5, text_style: "bold" },
                  { text: "Overview", x_align: 1, y_align: 1, margin: { bottom: "1.5pt" }, font_size: 6, text_color: "muted", link_to: "overview" },
                ],
              },
              {
                height: "1fr",
                margin: { top: "2mm" },
                pattern: "square",
                border: "thin",
                children: [
                  {
                    table: {
                      width: "32mm",
                      height: "24mm",
                      x_align: 1,
                      y_align: 0,
                      margin: "2mm",
                      bg_color: "#FFFFFF",
                      rows: [
                        {
                          height: "3.2mm",
                          border: { bottom: "thin" },
                          text: "{{month_short}} {{year}}",
                          link_to: "month",
                          x_align: 0,
                          y_align: 0.5,
                          font_size: 5.8,
                          text_style: "bold",
                        },
                        {
                          height: "2.5mm",
                          table: { fill: "weekdays", chars: 2, font_size: 4.3, text_color: "muted" },
                        },
                        {
                          height: "1fr",
                          table: {
                            fill: "month_matrix",
                            day_cell: {
                              highlight_week: true,
                              texts: [{ text: "{{day}}", badge: true, x_align: 0.5, y_align: 0.5, font_size: 4.9 }],
                            },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          },
        },
      ],
    },
  ];
}

export function resolveConfig(raw: DeepPartial<JournalConfig> = {}): JournalConfig {
  const year = raw.calendar?.year ?? new Date().getUTCFullYear();
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw new Error(`Invalid calendar.year: ${String(year)}. Expected integer between 1900 and 2100.`);
  }

  const startDate = raw.calendar?.start_date;
  const endDate = raw.calendar?.end_date;
  if (startDate !== undefined && endDate !== undefined) {
    const s = validateIsoDate(startDate, "calendar.start_date");
    const e = validateIsoDate(endDate, "calendar.end_date");
    if (e.getTime() < s.getTime()) {
      throw new Error(`calendar.end_date (${endDate}) must be on or after calendar.start_date (${startDate}).`);
    }
  } else if (startDate !== undefined || endDate !== undefined) {
    throw new Error("Specify both calendar.start_date and calendar.end_date, or omit both to generate the full year.");
  }

  const weekStart: WeekStart = raw.calendar?.week_start ?? "monday";
  if (weekStart !== "monday" && weekStart !== "sunday") {
    throw new Error(`Invalid calendar.week_start: "${String(weekStart)}". Expected "monday" or "sunday".`);
  }

  const preset: PaperPreset = raw.paper?.preset ?? "slim-tall";
  if (preset !== "custom" && !(preset in PAPER_PRESETS)) {
    throw new Error(
      `Invalid paper.preset: "${String(preset)}". Expected one of: ${Object.keys(PAPER_PRESETS).join(", ")}, custom.`,
    );
  }
  const presetDims = preset === "custom" ? PAPER_PRESETS["slim-tall"] : PAPER_PRESETS[preset];
  const widthMm = raw.paper?.width_mm ?? presetDims.width_mm;
  const heightMm = raw.paper?.height_mm ?? presetDims.height_mm;
  if (widthMm <= 20 || heightMm <= 20) {
    throw new Error(`Invalid paper dimensions: ${widthMm}x${heightMm}mm.`);
  }

  const pageMode: PageMode = raw.paper?.page_mode ?? "single";
  if (pageMode !== "single" && pageMode !== "spread") {
    throw new Error(`Invalid paper.page_mode: "${String(pageMode)}". Expected "single" or "spread".`);
  }

  const gridStyle: GridStyle = raw.grid?.style ?? "square";
  if (!VALID_GRID_STYLES.has(gridStyle)) {
    throw new Error(`Invalid grid.style: "${String(gridStyle)}".`);
  }
  const spacingMm = raw.grid?.spacing_mm ?? 3.55;
  if (spacingMm <= 0) {
    throw new Error(`Invalid grid.spacing_mm: ${String(spacingMm)}. Must be > 0.`);
  }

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
  for (const key of [
    "ink",
    "muted",
    "accent",
    "saturday_accent",
    "grid_line",
    "rule_line",
    "surface",
    "weekend_tint",
  ] as const) {
    validateHex(theme[key], `theme.${key}`);
  }

  const events: CalendarEventConfig[] = (raw.calendar?.events ?? []).map((ev, idx) => {
    if (!ev || typeof ev.date !== "string" || typeof ev.label !== "string") {
      throw new Error(`calendar.events[${idx}] must have "date" (YYYY-MM-DD) and "label".`);
    }
    validateIsoDate(ev.date, `calendar.events[${idx}].date`);
    const bg = ev.bg_color ?? ev.color;
    if (bg !== undefined) {
      validateHex(bg, `calendar.events[${idx}].bg_color`);
      assertNotReservedDayColor(bg, theme, `calendar.events[${idx}].bg_color`);
    }
    if (ev.text_color !== undefined) validateHex(ev.text_color, `calendar.events[${idx}].text_color`);
    return {
      date: ev.date,
      label: ev.label,
      ...(bg ? { color: bg, bg_color: bg } : {}),
      ...(ev.text_color ? { text_color: ev.text_color } : {}),
      ...(ev.calendar_name ? { calendar_name: ev.calendar_name } : {}),
    };
  });

  const calendars: CalendarLegendConfig[] = (raw.calendar?.calendars ?? []).map((c, idx) => {
    if (!c || typeof c.name !== "string" || typeof c.bg_color !== "string") {
      throw new Error(`calendar.calendars[${idx}] must have "name" and "bg_color".`);
    }
    validateHex(c.bg_color, `calendar.calendars[${idx}].bg_color`);
    assertNotReservedDayColor(c.bg_color, theme, `calendar.calendars[${idx}].bg_color`);
    const textColor = c.text_color ?? theme.ink;
    validateHex(textColor, `calendar.calendars[${idx}].text_color`);
    return { name: c.name, bg_color: c.bg_color, text_color: textColor };
  });

  const ics: CalendarIcsSourceConfig[] = (raw.calendar?.ics ?? []).map((src, idx) => {
    if (!src || typeof src.url !== "string" || !src.url.trim()) {
      throw new Error(`calendar.ics[${idx}] must have a non-empty "url".`);
    }
    const url = src.url.trim();
    if (!/^https?:\/\//i.test(url)) {
      throw new Error(`calendar.ics[${idx}].url must start with http:// or https://.`);
    }
    const bg = src.bg_color ?? "#FDE2D8";
    validateHex(bg, `calendar.ics[${idx}].bg_color`);
    assertNotReservedDayColor(bg, theme, `calendar.ics[${idx}].bg_color`);
    return {
      name: (src.name ?? "Calendar").trim() || "Calendar",
      url,
      bg_color: bg,
    };
  });

  const pages = (raw.pages as PageEntryConfig[] | undefined) ?? defaultPages();
  validatePages(pages, theme);

  return {
    calendar: {
      year,
      start_date: startDate,
      end_date: endDate,
      week_start: weekStart,
      month_names: raw.calendar?.month_names ?? DEFAULT_MONTH_NAMES,
      month_short_names: raw.calendar?.month_short_names ?? DEFAULT_MONTH_SHORT_NAMES,
      day_short_names: raw.calendar?.day_short_names ?? DEFAULT_DAY_SHORT_NAMES,
      weekend_days: raw.calendar?.weekend_days ?? [0, 6],
      events,
      calendars,
      ics,
    },
    paper: {
      preset,
      width_mm: widthMm,
      height_mm: heightMm,
      margins_mm: {
        top: raw.paper?.margins_mm?.top ?? presetDims.margins_mm.top,
        bottom: raw.paper?.margins_mm?.bottom ?? presetDims.margins_mm.bottom,
        inner: raw.paper?.margins_mm?.inner ?? presetDims.margins_mm.inner,
        outer: raw.paper?.margins_mm?.outer ?? presetDims.margins_mm.outer,
      },
      page_mode: pageMode,
    },
    grid: {
      style: gridStyle,
      spacing_mm: spacingMm,
    },
    theme,
    goodnotes: {
      hyperlinks: raw.goodnotes?.hyperlinks ?? true,
      bookmarks: raw.goodnotes?.bookmarks ?? true,
    },
    pages,
  };
}
