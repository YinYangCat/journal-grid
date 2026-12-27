import { getStdComponents } from "./std.js";

export type WeekStart = "monday" | "sunday";
export type PaperPreset = "slim-tall" | "b6-slim" | "a5" | "custom";
export type PageMode = "single" | "spread";
export type GridStyle = "square" | "dot" | "lined" | "blank";
export type PatternFit = "tile" | "snap" | "center";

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
  style?: BorderLineStyle | string;
  weight?: MarginValue | "thin" | "thick";
  color?: string;
}

export type BorderEdgeConfig = BorderShorthand | BorderEdgeObjectConfig | string;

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

export type MarginValue = number | string; // number = mm, "2mm" / "1.5pt", or "{{ expr }}"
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
  pattern_fit: PatternFit;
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

export type CalendarNameMap = Record<string, string>;

export interface CalendarConfig {
  year: number;
  start_date: string;
  end_date: string;
  week_start: WeekStart;
  month_names: CalendarNameMap; // "1".."12"
  month_short: CalendarNameMap; // "1".."12"
  day_short: CalendarNameMap; // "0".."6" (0=Sun .. 6=Sat)
  weekend_days: number[]; // 0=Sun .. 6=Sat
  events: CalendarEventConfig[];
  calendars: CalendarLegendConfig[];
  ics: CalendarIcsSourceConfig[];
}

export interface TextItemConfig {
  text: string | number | boolean;
  x_align?: number | string;
  y_align?: number | string;
  margin?: MarginConfig;
  text_color?: string;
  text_style?: TextStyle | string;
  font_weight?: FontWeight | string;
  font_style?: FontStyle | string;
  font_size?: number | string;
  rotate?: number | string;
  bg_color?: string | null;
  dot_color?: string | null;
  badge?: boolean | string;
  badge_colors?: string[] | string | null;
  link_to?: string;
  opacity?: number | string;
}

export type ShapeKind = "square" | "circle";

export interface ShapeItemConfig {
  kind: ShapeKind | string;
  size?: MarginValue;
  width?: MarginValue;
  height?: MarginValue;
  fill?: string;
  stroke?: string;
  stroke_width?: MarginValue;
  radius?: MarginValue;
  x_align?: number | string;
  y_align?: number | string;
  margin?: MarginConfig;
}

export interface ComponentUseChildConfig {
  use: string;
  with?: Record<string, unknown>;
  let?: Record<string, unknown>;
  width?: number | string;
  height?: number | string;
  x_align?: number | string;
  y_align?: number | string;
  margin?: MarginConfig;
  bg_color?: string | null;
  border?: BorderConfig;
}

export type CellChildConfig =
  | TextItemConfig
  | { shape: ShapeItemConfig }
  | { table: TableConfig }
  | ComponentUseChildConfig;

export interface CellConfig {
  let?: Record<string, unknown>;
  use?: string;
  with?: Record<string, unknown>;

  width?: number | string;
  height?: number | string;
  bg_color?: string | null;
  pattern?: GridStyle | string;
  pattern_fit?: PatternFit | string;
  spacing_mm?: number | string;
  border?: BorderConfig;

  margin?: MarginConfig;
  x_align?: number | string;
  y_align?: number | string;
  text_color?: string;
  text_style?: TextStyle | string;
  font_weight?: FontWeight | string;
  font_style?: FontStyle | string;
  font_size?: number | string;
  rotate?: number | string;

  // Content shorthands (all compile into children[])
  text?: string | number | boolean;
  link_to?: string;
  texts?: TextItemConfig[];
  shape?: ShapeItemConfig;
  shapes?: ShapeItemConfig[];
  table?: TableConfig;
  children?: CellChildConfig[];

  // Direct table shorthands (lets a page or cell act as a table without extra nesting)
  rows?: TableRowsConfig;
  columns?: TableColumnsConfig;
  cell?: CellConfig;
}

export interface TableRowObjectConfig extends CellConfig {
  id?: string;
  name?: string;
  repeat?: number | string;
  height?: number | string;
  cells?: Record<string, CellConfig>;
}

export type TableRowsConfig =
  | number
  | string
  | Array<string | TableRowObjectConfig>
  | Record<string, TableRowObjectConfig | null>;

export interface TableColumnObjectConfig {
  id?: string;
  name?: string;
  width?: number | string;
  border?: BorderConfig;
  bg_color?: string | null;
  pattern?: GridStyle | string;
  pattern_fit?: PatternFit | string;
  spacing_mm?: number | string;
  margin?: MarginConfig;
  x_align?: number | string;
  y_align?: number | string;
  text_color?: string;
  text_style?: TextStyle | string;
  font_weight?: FontWeight | string;
  font_style?: FontStyle | string;
  font_size?: number | string;
  rotate?: number | string;
  text?: string | number | boolean;
  texts?: TextItemConfig[];
  shape?: ShapeItemConfig;
  shapes?: ShapeItemConfig[];
  table?: TableConfig;
  children?: CellChildConfig[];
  columns?: TableColumnsConfig;
  rows?: Record<string, CellConfig>;
}

export type TableColumnEntryConfig = string | TableColumnObjectConfig;

export type TableColumnsConfig =
  | number
  | string
  | TableColumnEntryConfig[]
  | Record<string, TableColumnObjectConfig | null>;

export interface TableConfig {
  width?: string;
  height?: string;
  x_align?: number | string;
  y_align?: number | string;
  margin?: MarginConfig;

  bg_color?: string | null;
  pattern?: GridStyle | string;
  pattern_fit?: PatternFit | string;
  spacing_mm?: number | string;
  border?: BorderConfig;
  text_color?: string;
  text_style?: TextStyle | string;
  font_weight?: FontWeight | string;
  font_style?: FontStyle | string;
  font_size?: number | string;
  rotate?: number | string;
  text?: string | number | boolean;
  shape?: ShapeItemConfig;

  rows?: TableRowsConfig;
  columns?: TableColumnsConfig;
  cell?: CellConfig;
}

export interface ComponentDefConfig extends CellConfig {
  params?: Record<string, unknown>;
  name?: string;
  anchor?: string;
  page?: CellConfig;
  left?: CellConfig;
  right?: CellConfig;
}

export interface PageEntryConfig {
  repeat?: number | string;
  let?: Record<string, unknown>;
  items?: PageEntryConfig[];
  use?: string;
  with?: Record<string, unknown>;
  name?: string;
  anchor?: string;
  count?: number;
  page?: CellConfig;
  left?: CellConfig;
  right?: CellConfig;
}

export interface JournalConfig {
  vars: Record<string, unknown>;
  calendar: CalendarConfig;
  paper: PaperConfig;
  grid: GridConfig;
  theme: ThemeConfig;
  goodnotes: GoodNotesConfig;
  components: Record<string, ComponentDefConfig>;
  pages: PageEntryConfig[];
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export interface RawCalendarInput {
  year?: number;
  start_date?: string;
  end_date?: string;
  week_start?: WeekStart;
  month_names?: Record<string | number, string> | string[];
  month_short?: Record<string | number, string> | string[];
  day_short?: Record<string | number, string> | string[];
  weekend_days?: number[];
  events?: CalendarEventConfig[];
  calendars?: CalendarLegendConfig[];
  ics?: CalendarIcsSourceConfig[];
}

export type RawJournalConfig = Omit<DeepPartial<JournalConfig>, "calendar" | "components" | "vars"> & {
  vars?: Record<string, unknown>;
  calendar?: RawCalendarInput;
  components?: Record<string, ComponentDefConfig>;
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

export const DEFAULT_MONTH_NAMES: CalendarNameMap = {
  "1": "January",
  "2": "February",
  "3": "March",
  "4": "April",
  "5": "May",
  "6": "June",
  "7": "July",
  "8": "August",
  "9": "September",
  "10": "October",
  "11": "November",
  "12": "December",
};

export const DEFAULT_MONTH_SHORT: CalendarNameMap = {
  "1": "Jan",
  "2": "Feb",
  "3": "Mar",
  "4": "Apr",
  "5": "May",
  "6": "Jun",
  "7": "Jul",
  "8": "Aug",
  "9": "Sep",
  "10": "Oct",
  "11": "Nov",
  "12": "Dec",
};

export const DEFAULT_DAY_SHORT: CalendarNameMap = {
  "0": "Sun",
  "1": "Mon",
  "2": "Tue",
  "3": "Wed",
  "4": "Thu",
  "5": "Fri",
  "6": "Sat",
};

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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const TRACK_RE = /^(\d+(?:\.\d+)?)(mm|fr)$/;
const DIM_RE = /^(\d+(?:\.\d+)?)(mm|%)$/;
const LEN_RE = /^(\d+(?:\.\d+)?)(mm|pt)$/;

export const VALID_GRID_STYLES = new Set<GridStyle>(["square", "dot", "lined", "blank"]);
export const VALID_PATTERN_FITS = new Set<PatternFit>(["tile", "snap", "center"]);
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

export function isExprString(value: unknown): value is string {
  return typeof value === "string" && value.includes("{{");
}

function isPlainObject(value: unknown): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return isPlainObject(value);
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
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a number, length string, or margin object.`);
  }
  const x = raw.x !== undefined ? parseLengthMm(raw.x as MarginValue, `${fieldPath}.x`) : undefined;
  const y = raw.y !== undefined ? parseLengthMm(raw.y as MarginValue, `${fieldPath}.y`) : undefined;
  const inner = raw.inner !== undefined ? parseLengthMm(raw.inner as MarginValue, `${fieldPath}.inner`) : undefined;
  const outer = raw.outer !== undefined ? parseLengthMm(raw.outer as MarginValue, `${fieldPath}.outer`) : undefined;

  const sideLeft = side === "right" ? inner : outer;
  const sideRight = side === "right" ? outer : inner;

  return {
    top: raw.top !== undefined ? parseLengthMm(raw.top as MarginValue, `${fieldPath}.top`) : (y ?? fallback.top),
    bottom:
      raw.bottom !== undefined ? parseLengthMm(raw.bottom as MarginValue, `${fieldPath}.bottom`) : (y ?? fallback.bottom),
    left:
      raw.left !== undefined
        ? parseLengthMm(raw.left as MarginValue, `${fieldPath}.left`)
        : (sideLeft ?? x ?? fallback.left),
    right:
      raw.right !== undefined
        ? parseLengthMm(raw.right as MarginValue, `${fieldPath}.right`)
        : (sideRight ?? x ?? fallback.right),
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
    return raw;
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
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a border shorthand or { style, weight, color }.`);
  }
  const obj = raw as BorderEdgeObjectConfig;
  const style = (obj.style ?? (obj.weight !== undefined ? "solid" : fallback.style)) as BorderLineStyle;
  if (!VALID_BORDER_LINE_STYLES.has(style)) {
    throw new Error(`${fieldPath}.style ("${String(style)}") must be none, solid, dashed, or dotted.`);
  }
  const weight_pt =
    obj.weight !== undefined
      ? parseWeightPt(obj.weight, `${fieldPath}.weight`)
      : style === "none"
        ? 0
        : fallback.weight_pt > 0
          ? fallback.weight_pt
          : 0.35;
  const color =
    obj.color !== undefined
      ? theme
        ? (resolveColor(obj.color, theme, `${fieldPath}.color`) ?? null)
        : obj.color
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
  if (typeof raw === "string" || (isPlainRecord(raw) && ("style" in raw || "weight" in raw || "color" in raw))) {
    const edge = resolveBorderEdge(raw as BorderEdgeConfig, fieldPath, theme);
    return { top: { ...edge }, right: { ...edge }, bottom: { ...edge }, left: { ...edge } };
  }
  if (!isPlainRecord(raw)) {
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

export function validateFontWeight(weight: FontWeight | string | undefined, fieldPath: string): void {
  if (weight === undefined || isExprString(weight)) return;
  if (typeof weight === "number") {
    if (!Number.isFinite(weight) || weight < 100 || weight > 900) {
      throw new Error(`${fieldPath} must be between 100 and 900 (or a weight name like "regular", "medium", "bold").`);
    }
    return;
  }
  if (!VALID_FONT_WEIGHT_NAMES.has(weight as FontWeightName)) {
    throw new Error(
      `${fieldPath} ("${String(weight)}") must be one of: ${[...VALID_FONT_WEIGHT_NAMES].join(", ")} or 100..900.`,
    );
  }
}

export function validateFontStyle(style: FontStyle | string | undefined, fieldPath: string): void {
  if (style === undefined || isExprString(style)) return;
  if (!VALID_FONT_STYLES.has(style as FontStyle)) {
    throw new Error(`${fieldPath} ("${String(style)}") must be "normal" or "italic".`);
  }
}

export function validateAlign(value: number | string | undefined, fieldPath: string): void {
  if (value === undefined || isExprString(value)) return;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${fieldPath} must be a number in [0, 1] (0 = start/left/top, 1 = end/right/bottom).`);
  }
}

export function resolveColor(
  value: string | null | undefined,
  theme: ThemeConfig,
  fieldPath: string,
): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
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

function validateMaybeColor(value: string | null | undefined, theme: ThemeConfig, fieldPath: string): void {
  if (value === undefined || value === null || isExprString(value)) return;
  resolveColor(value, theme, fieldPath);
}

function validateMaybeMargin(raw: MarginConfig | undefined, fieldPath: string): void {
  if (raw === undefined || isExprString(raw)) return;
  if (typeof raw === "number" || typeof raw === "string") {
    parseLengthMm(raw, fieldPath);
    return;
  }
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a number, length string, or margin object.`);
  }
  for (const key of ["top", "right", "bottom", "left", "x", "y", "inner", "outer"] as const) {
    const v = raw[key];
    if (v !== undefined && !isExprString(v)) {
      parseLengthMm(v as MarginValue, `${fieldPath}.${key}`);
    }
  }
}

function validateMaybeBorderEdge(raw: BorderEdgeConfig | undefined, theme: ThemeConfig, fieldPath: string): void {
  if (raw === undefined || isExprString(raw)) return;
  if (typeof raw === "string") {
    resolveBorderEdge(raw, fieldPath, theme);
    return;
  }
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a border shorthand or { style, weight, color }.`);
  }
  const obj = raw as BorderEdgeObjectConfig;
  if (obj.style !== undefined && !isExprString(obj.style) && !VALID_BORDER_LINE_STYLES.has(obj.style as BorderLineStyle)) {
    throw new Error(`${fieldPath}.style ("${String(obj.style)}") must be none, solid, dashed, or dotted.`);
  }
  if (obj.weight !== undefined && !isExprString(obj.weight)) {
    parseWeightPt(obj.weight, `${fieldPath}.weight`);
  }
  if (obj.color !== undefined && !isExprString(obj.color)) {
    resolveColor(obj.color, theme, `${fieldPath}.color`);
  }
}

function validateMaybeBorder(raw: BorderConfig | undefined, theme: ThemeConfig, fieldPath: string): void {
  if (raw === undefined || isExprString(raw)) return;
  if (typeof raw === "string") {
    resolveBorderEdge(raw, fieldPath, theme);
    return;
  }
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a border style/object or { top, right, bottom, left }.`);
  }
  if ("style" in raw || "weight" in raw || "color" in raw) {
    validateMaybeBorderEdge(raw as BorderEdgeObjectConfig, theme, fieldPath);
    return;
  }
  for (const side of ["top", "right", "bottom", "left"] as const) {
    validateMaybeBorderEdge(raw[side] as BorderEdgeConfig | undefined, theme, `${fieldPath}.${side}`);
  }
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

function normalizeCalendarNameMap(
  raw: Record<string | number, string> | string[] | undefined,
  defaults: CalendarNameMap,
  minKey: number,
  maxKey: number,
  fieldPath: string,
): CalendarNameMap {
  if (raw === undefined) {
    return { ...defaults };
  }
  const out: CalendarNameMap = { ...defaults };
  if (Array.isArray(raw)) {
    const expected = maxKey - minKey + 1;
    if (raw.length !== expected) {
      throw new Error(`${fieldPath} array must have exactly ${expected} entries, got ${raw.length}.`);
    }
    raw.forEach((val, idx) => {
      if (typeof val !== "string") {
        throw new Error(`${fieldPath}[${idx}] must be a string.`);
      }
      out[String(minKey + idx)] = val;
    });
    return out;
  }
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a key-value map (${minKey}..${maxKey}) or an array.`);
  }
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v !== "string") {
      throw new Error(`${fieldPath}["${k}"] must be a string.`);
    }
    out[String(k)] = v;
  }
  return out;
}

function validateRepeatValue(raw: number | string | undefined, fieldPath: string): void {
  if (raw === undefined || isExprString(raw)) return;
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) {
    throw new Error(`${fieldPath} must be a non-negative integer or a "{{ ... }}" expression.`);
  }
}

function validateLetBlock(raw: Record<string, unknown> | undefined, fieldPath: string): void {
  if (raw === undefined) return;
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a key-value map.`);
  }
}

function validateWithBlock(raw: Record<string, unknown> | undefined, fieldPath: string): void {
  if (raw === undefined) return;
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a key-value map.`);
  }
}

function assertNoLegacyFields(obj: Record<string, unknown>, fieldPath: string): void {
  for (const legacy of ["fill", "slice", "chars", "day_cell", "month_cell"] as const) {
    if (obj[legacy] !== undefined) {
      throw new Error(
        `Legacy v1 field "${legacy}" is not supported in v2 (${fieldPath}). Use parameterized tables/components instead.`,
      );
    }
  }
}

function validateShapeItem(item: ShapeItemConfig, theme: ThemeConfig, fieldPath: string): void {
  if (!isPlainObject(item)) {
    throw new Error(`${fieldPath} must be a shape object.`);
  }
  if (!isExprString(item.kind) && item.kind !== "square" && item.kind !== "circle") {
    throw new Error(`${fieldPath}.kind ("${String(item.kind)}") must be "square" or "circle".`);
  }
  if (item.size !== undefined && !isExprString(item.size)) parseLengthMm(item.size, `${fieldPath}.size`);
  if (item.width !== undefined && !isExprString(item.width)) parseLengthMm(item.width, `${fieldPath}.width`);
  if (item.height !== undefined && !isExprString(item.height)) parseLengthMm(item.height, `${fieldPath}.height`);
  if (item.fill !== undefined && item.fill !== "none") validateMaybeColor(item.fill, theme, `${fieldPath}.fill`);
  if (item.stroke !== undefined && item.stroke !== "none") {
    validateMaybeColor(item.stroke, theme, `${fieldPath}.stroke`);
  }
  if (item.stroke_width !== undefined && !isExprString(item.stroke_width)) {
    parseLengthMm(item.stroke_width, `${fieldPath}.stroke_width`);
  }
  if (item.radius !== undefined && !isExprString(item.radius)) parseLengthMm(item.radius, `${fieldPath}.radius`);
  validateAlign(item.x_align, `${fieldPath}.x_align`);
  validateAlign(item.y_align, `${fieldPath}.y_align`);
  validateMaybeMargin(item.margin, `${fieldPath}.margin`);
}

function validateTextItem(item: TextItemConfig, theme: ThemeConfig, fieldPath: string): void {
  if (!isPlainObject(item) || item.text === undefined) {
    throw new Error(`${fieldPath}.text is required.`);
  }
  if (typeof item.text !== "string" && typeof item.text !== "number" && typeof item.text !== "boolean") {
    throw new Error(`${fieldPath}.text must be a string, number, or boolean.`);
  }
  validateAlign(item.x_align, `${fieldPath}.x_align`);
  validateAlign(item.y_align, `${fieldPath}.y_align`);
  validateMaybeMargin(item.margin, `${fieldPath}.margin`);
  validateMaybeColor(item.text_color, theme, `${fieldPath}.text_color`);
  validateMaybeColor(item.bg_color, theme, `${fieldPath}.bg_color`);
  validateMaybeColor(item.dot_color, theme, `${fieldPath}.dot_color`);
  if (item.text_style !== undefined && !isExprString(item.text_style) && !VALID_TEXT_STYLES.has(item.text_style as TextStyle)) {
    throw new Error(`${fieldPath}.text_style ("${String(item.text_style)}") must be normal, bold, italic, or bold_italic.`);
  }
  validateFontWeight(item.font_weight, `${fieldPath}.font_weight`);
  validateFontStyle(item.font_style, `${fieldPath}.font_style`);
  if (item.font_size !== undefined && !isExprString(item.font_size)) {
    if (typeof item.font_size !== "number" || item.font_size <= 0) {
      throw new Error(`${fieldPath}.font_size must be a positive number.`);
    }
  }
  if (item.rotate !== undefined && !isExprString(item.rotate)) {
    if (typeof item.rotate !== "number" || !Number.isFinite(item.rotate)) {
      throw new Error(`${fieldPath}.rotate must be a finite number (degrees).`);
    }
  }
  if (item.opacity !== undefined && !isExprString(item.opacity)) {
    if (typeof item.opacity !== "number" || item.opacity < 0 || item.opacity > 1) {
      throw new Error(`${fieldPath}.opacity must be in [0, 1].`);
    }
  }
  if (item.badge_colors !== undefined && item.badge_colors !== null && !isExprString(item.badge_colors)) {
    if (!Array.isArray(item.badge_colors)) {
      throw new Error(`${fieldPath}.badge_colors must be an array of hex colors or a "{{ ... }}" expression.`);
    }
    item.badge_colors.forEach((c, i) => validateHex(c, `${fieldPath}.badge_colors[${i}]`));
  }
}

function validateCellChild(ch: CellChildConfig, theme: ThemeConfig, fieldPath: string, depth: number): void {
  if (!isPlainObject(ch)) {
    throw new Error(`${fieldPath} must be a text item, { shape: ... }, { table: ... }, or { use: ... }.`);
  }
  if ("use" in ch && ch.use !== undefined) {
    const u = ch as ComponentUseChildConfig;
    if (typeof u.use !== "string" || !u.use.trim()) {
      throw new Error(`${fieldPath}.use must be a non-empty component name.`);
    }
    validateLetBlock(u.let, `${fieldPath}.let`);
    validateWithBlock(u.with, `${fieldPath}.with`);
    if (u.width !== undefined && !isExprString(u.width) && typeof u.width === "string") {
      parseDim(u.width, `${fieldPath}.width`);
    }
    if (u.height !== undefined && !isExprString(u.height) && typeof u.height === "string") {
      parseDim(u.height, `${fieldPath}.height`);
    }
    validateAlign(u.x_align, `${fieldPath}.x_align`);
    validateAlign(u.y_align, `${fieldPath}.y_align`);
    validateMaybeMargin(u.margin, `${fieldPath}.margin`);
    validateMaybeColor(u.bg_color, theme, `${fieldPath}.bg_color`);
    validateMaybeBorder(u.border, theme, `${fieldPath}.border`);
    return;
  }
  if ("table" in ch && ch.table !== undefined) {
    validateTable(ch.table, theme, `${fieldPath}.table`, depth + 1);
    return;
  }
  if ("shape" in ch && ch.shape !== undefined) {
    validateShapeItem(ch.shape, theme, `${fieldPath}.shape`);
    return;
  }
  validateTextItem(ch as unknown as TextItemConfig, theme, fieldPath);
}

function validateColumns(cols: TableColumnsConfig, theme: ThemeConfig, fieldPath: string, depth = 1): void {
  if (depth > 8) {
    throw new Error(`${fieldPath} exceeds maximum column nesting depth (8).`);
  }
  if (typeof cols === "string") {
    if (!isExprString(cols)) {
      throw new Error(`${fieldPath} ("${cols}") must be a positive integer, a "{{ ... }}" expression, an array, or a map.`);
    }
    return;
  }
  if (typeof cols === "number") {
    if (!Number.isInteger(cols) || cols < 0 || cols > 64) {
      throw new Error(`${fieldPath} must be an integer between 0 and 64.`);
    }
    return;
  }

  const validateColObj = (c: TableColumnObjectConfig, p: string): void => {
    assertNoLegacyFields(c as unknown as Record<string, unknown>, p);
    if (c.width !== undefined && !isExprString(c.width)) parseTrack(c.width, `${p}.width`);
    validateMaybeBorder(c.border, theme, `${p}.border`);
    validateMaybeColor(c.bg_color, theme, `${p}.bg_color`);
    if (c.pattern !== undefined && !isExprString(c.pattern) && !VALID_GRID_STYLES.has(c.pattern as GridStyle)) {
      throw new Error(`${p}.pattern ("${String(c.pattern)}") must be square, dot, lined, or blank.`);
    }
    if (c.pattern_fit !== undefined && !isExprString(c.pattern_fit) && !VALID_PATTERN_FITS.has(c.pattern_fit as PatternFit)) {
      throw new Error(`${p}.pattern_fit ("${String(c.pattern_fit)}") must be tile, snap, or center.`);
    }
    validateMaybeMargin(c.margin, `${p}.margin`);
    validateAlign(c.x_align, `${p}.x_align`);
    validateAlign(c.y_align, `${p}.y_align`);
    validateMaybeColor(c.text_color, theme, `${p}.text_color`);
    if (c.text_style !== undefined && !isExprString(c.text_style) && !VALID_TEXT_STYLES.has(c.text_style as TextStyle)) {
      throw new Error(`${p}.text_style must be normal, bold, italic, or bold_italic.`);
    }
    validateFontWeight(c.font_weight, `${p}.font_weight`);
    validateFontStyle(c.font_style, `${p}.font_style`);
    if (c.font_size !== undefined && !isExprString(c.font_size) && (typeof c.font_size !== "number" || c.font_size <= 0)) {
      throw new Error(`${p}.font_size must be positive.`);
    }
    if (c.texts !== undefined) {
      if (!Array.isArray(c.texts)) throw new Error(`${p}.texts must be an array.`);
      c.texts.forEach((t, i) => validateTextItem(t, theme, `${p}.texts[${i}]`));
    }
    if (c.shape !== undefined) validateShapeItem(c.shape, theme, `${p}.shape`);
    if (c.shapes !== undefined) {
      if (!Array.isArray(c.shapes)) throw new Error(`${p}.shapes must be an array.`);
      c.shapes.forEach((s, i) => validateShapeItem(s, theme, `${p}.shapes[${i}]`));
    }
    if (c.table !== undefined) validateTable(c.table, theme, `${p}.table`, depth + 1);
    if (c.children !== undefined) {
      if (!Array.isArray(c.children)) throw new Error(`${p}.children must be an array.`);
      c.children.forEach((ch, i) => validateCellChild(ch, theme, `${p}.children[${i}]`, depth + 1));
    }
    if (c.columns !== undefined) validateColumns(c.columns, theme, `${p}.columns`, depth + 1);
    if (c.rows !== undefined) {
      if (!isPlainRecord(c.rows)) {
        throw new Error(`${p}.rows must be a map of row keys to cell overrides.`);
      }
      for (const [rowKey, cellOverride] of Object.entries(c.rows)) {
        if (cellOverride) {
          validateCell(cellOverride, theme, `${p}.rows["${rowKey}"]`, depth + 1);
        }
      }
    }
  };

  if (Array.isArray(cols)) {
    if (cols.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    cols.forEach((entry, idx) => {
      if (typeof entry === "string") return;
      if (isPlainRecord(entry)) {
        validateColObj(entry as TableColumnObjectConfig, `${fieldPath}[${idx}]`);
      } else {
        throw new Error(`${fieldPath}[${idx}] must be a string or column object.`);
      }
    });
    return;
  }

  if (isPlainRecord(cols)) {
    const entries = Object.entries(cols);
    if (entries.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    for (const [key, val] of entries) {
      if (val !== null && val !== undefined) {
        validateColObj(val as TableColumnObjectConfig, `${fieldPath}["${key}"]`);
      }
    }
    return;
  }

  throw new Error(`${fieldPath} must be an integer, a "{{ ... }}" expression, an array, or a column map.`);
}

function validateRows(rows: TableRowsConfig, theme: ThemeConfig, fieldPath: string, depth: number): void {
  if (typeof rows === "string") {
    if (!isExprString(rows)) {
      throw new Error(`${fieldPath} ("${rows}") must be a non-negative integer, a "{{ ... }}" expression, an array, or a map.`);
    }
    return;
  }
  if (typeof rows === "number") {
    if (!Number.isInteger(rows) || rows < 0 || rows > 500) {
      throw new Error(`${fieldPath} must be an integer between 0 and 500.`);
    }
    return;
  }

  const validateRowObj = (r: TableRowObjectConfig, p: string): void => {
    validateRepeatValue(r.repeat, `${p}.repeat`);
    if (r.height !== undefined && !isExprString(r.height)) parseTrack(r.height, `${p}.height`);
    validateCell(r, theme, p, depth + 1);
    if (r.cells !== undefined) {
      if (!isPlainRecord(r.cells)) {
        throw new Error(`${p}.cells must be a map of column keys to cell configs.`);
      }
      for (const [colKey, cellCfg] of Object.entries(r.cells)) {
        validateCell(cellCfg, theme, `${p}.cells["${colKey}"]`, depth + 1);
      }
    }
  };

  if (Array.isArray(rows)) {
    if (rows.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    rows.forEach((entry, idx) => {
      if (typeof entry === "string") return;
      if (isPlainRecord(entry)) {
        validateRowObj(entry as TableRowObjectConfig, `${fieldPath}[${idx}]`);
      } else {
        throw new Error(`${fieldPath}[${idx}] must be a string or row object.`);
      }
    });
    return;
  }

  if (isPlainRecord(rows)) {
    const entries = Object.entries(rows);
    if (entries.length === 0) throw new Error(`${fieldPath} must not be empty.`);
    for (const [key, val] of entries) {
      if (key === "days_of_month" || key === "days_of_week") {
        throw new Error(
          `Legacy v1 row key "${key}" is not supported in v2 (${fieldPath}). Use repeat + let instead.`,
        );
      }
      if (val !== null && val !== undefined) {
        validateRowObj(val as TableRowObjectConfig, `${fieldPath}["${key}"]`);
      }
    }
    return;
  }

  throw new Error(`${fieldPath} must be an integer, a "{{ ... }}" expression, an array, or a map.`);
}

function validateTable(tbl: TableConfig, theme: ThemeConfig, fieldPath: string, depth = 1): void {
  if (depth > 12) {
    throw new Error(`${fieldPath} exceeds maximum table nesting depth (12).`);
  }
  if (!isPlainObject(tbl)) {
    throw new Error(`${fieldPath} must be a table object.`);
  }
  assertNoLegacyFields(tbl as unknown as Record<string, unknown>, fieldPath);
  if (tbl.width !== undefined && !isExprString(tbl.width)) parseDim(tbl.width, `${fieldPath}.width`);
  if (tbl.height !== undefined && !isExprString(tbl.height)) parseDim(tbl.height, `${fieldPath}.height`);
  validateAlign(tbl.x_align, `${fieldPath}.x_align`);
  validateAlign(tbl.y_align, `${fieldPath}.y_align`);
  validateMaybeMargin(tbl.margin, `${fieldPath}.margin`);
  validateMaybeColor(tbl.bg_color, theme, `${fieldPath}.bg_color`);
  if (tbl.pattern !== undefined && !isExprString(tbl.pattern) && !VALID_GRID_STYLES.has(tbl.pattern as GridStyle)) {
    throw new Error(`${fieldPath}.pattern ("${String(tbl.pattern)}") must be square, dot, lined, or blank.`);
  }
  if (tbl.pattern_fit !== undefined && !isExprString(tbl.pattern_fit) && !VALID_PATTERN_FITS.has(tbl.pattern_fit as PatternFit)) {
    throw new Error(`${fieldPath}.pattern_fit ("${String(tbl.pattern_fit)}") must be tile, snap, or center.`);
  }
  if (tbl.spacing_mm !== undefined && !isExprString(tbl.spacing_mm)) {
    if (typeof tbl.spacing_mm !== "number" || tbl.spacing_mm <= 0) {
      throw new Error(`${fieldPath}.spacing_mm must be > 0.`);
    }
  }
  validateMaybeBorder(tbl.border, theme, `${fieldPath}.border`);
  validateMaybeColor(tbl.text_color, theme, `${fieldPath}.text_color`);
  if (tbl.text_style !== undefined && !isExprString(tbl.text_style) && !VALID_TEXT_STYLES.has(tbl.text_style as TextStyle)) {
    throw new Error(`${fieldPath}.text_style must be normal, bold, italic, or bold_italic.`);
  }
  validateFontWeight(tbl.font_weight, `${fieldPath}.font_weight`);
  validateFontStyle(tbl.font_style, `${fieldPath}.font_style`);
  if (tbl.font_size !== undefined && !isExprString(tbl.font_size)) {
    if (typeof tbl.font_size !== "number" || tbl.font_size <= 0) {
      throw new Error(`${fieldPath}.font_size must be positive.`);
    }
  }
  if (tbl.shape !== undefined) validateShapeItem(tbl.shape, theme, `${fieldPath}.shape`);
  if (tbl.rows !== undefined) validateRows(tbl.rows, theme, `${fieldPath}.rows`, depth);
  if (tbl.columns !== undefined) validateColumns(tbl.columns, theme, `${fieldPath}.columns`, 1);
  if (tbl.cell !== undefined) validateCell(tbl.cell, theme, `${fieldPath}.cell`, depth + 1);
}

function validateCell(cell: CellConfig, theme: ThemeConfig, fieldPath: string, depth = 1): void {
  if (!isPlainObject(cell)) {
    throw new Error(`${fieldPath} must be a cell object.`);
  }
  assertNoLegacyFields(cell as unknown as Record<string, unknown>, fieldPath);
  validateLetBlock(cell.let, `${fieldPath}.let`);
  if (cell.use !== undefined && (typeof cell.use !== "string" || !cell.use.trim())) {
    throw new Error(`${fieldPath}.use must be a non-empty component name.`);
  }
  validateWithBlock(cell.with, `${fieldPath}.with`);
  validateMaybeColor(cell.bg_color, theme, `${fieldPath}.bg_color`);
  if (cell.pattern !== undefined && !isExprString(cell.pattern) && !VALID_GRID_STYLES.has(cell.pattern as GridStyle)) {
    throw new Error(`${fieldPath}.pattern ("${String(cell.pattern)}") must be square, dot, lined, or blank.`);
  }
  if (cell.pattern_fit !== undefined && !isExprString(cell.pattern_fit) && !VALID_PATTERN_FITS.has(cell.pattern_fit as PatternFit)) {
    throw new Error(`${fieldPath}.pattern_fit ("${String(cell.pattern_fit)}") must be tile, snap, or center.`);
  }
  if (cell.spacing_mm !== undefined && !isExprString(cell.spacing_mm)) {
    if (typeof cell.spacing_mm !== "number" || cell.spacing_mm <= 0) {
      throw new Error(`${fieldPath}.spacing_mm must be > 0.`);
    }
  }
  validateMaybeBorder(cell.border, theme, `${fieldPath}.border`);
  validateMaybeMargin(cell.margin, `${fieldPath}.margin`);
  validateAlign(cell.x_align, `${fieldPath}.x_align`);
  validateAlign(cell.y_align, `${fieldPath}.y_align`);
  validateMaybeColor(cell.text_color, theme, `${fieldPath}.text_color`);
  if (cell.text_style !== undefined && !isExprString(cell.text_style) && !VALID_TEXT_STYLES.has(cell.text_style as TextStyle)) {
    throw new Error(`${fieldPath}.text_style must be normal, bold, italic, or bold_italic.`);
  }
  validateFontWeight(cell.font_weight, `${fieldPath}.font_weight`);
  validateFontStyle(cell.font_style, `${fieldPath}.font_style`);
  if (cell.font_size !== undefined && !isExprString(cell.font_size)) {
    if (typeof cell.font_size !== "number" || cell.font_size <= 0) {
      throw new Error(`${fieldPath}.font_size must be positive.`);
    }
  }
  if (cell.texts !== undefined) {
    if (!Array.isArray(cell.texts)) throw new Error(`${fieldPath}.texts must be an array.`);
    cell.texts.forEach((t, i) => validateTextItem(t, theme, `${fieldPath}.texts[${i}]`));
  }
  if (cell.shape !== undefined) validateShapeItem(cell.shape, theme, `${fieldPath}.shape`);
  if (cell.shapes !== undefined) {
    if (!Array.isArray(cell.shapes)) throw new Error(`${fieldPath}.shapes must be an array.`);
    cell.shapes.forEach((s, i) => validateShapeItem(s, theme, `${fieldPath}.shapes[${i}]`));
  }
  if (cell.table !== undefined) validateTable(cell.table, theme, `${fieldPath}.table`, depth + 1);
  if (cell.rows !== undefined || cell.columns !== undefined || cell.cell !== undefined) {
    validateTable(
      { rows: cell.rows, columns: cell.columns, cell: cell.cell },
      theme,
      fieldPath,
      depth + 1,
    );
  }
  if (cell.children !== undefined) {
    if (!Array.isArray(cell.children)) throw new Error(`${fieldPath}.children must be an array.`);
    cell.children.forEach((ch, i) => validateCellChild(ch, theme, `${fieldPath}.children[${i}]`, depth + 1));
  }
}

function validateComponentDef(def: ComponentDefConfig, theme: ThemeConfig, fieldPath: string): void {
  if (!isPlainObject(def)) {
    throw new Error(`${fieldPath} must be a component definition object.`);
  }
  if (def.params !== undefined && !isPlainRecord(def.params)) {
    throw new Error(`${fieldPath}.params must be a parameter map.`);
  }
  validateLetBlock(def.let, `${fieldPath}.let`);
  const hasPage = def.page !== undefined || def.left !== undefined || def.right !== undefined;
  if (hasPage) {
    if (def.page !== undefined && (def.left !== undefined || def.right !== undefined)) {
      throw new Error(`${fieldPath} cannot define both "page" and "left"/"right".`);
    }
    if (def.page !== undefined) validateCell(def.page, theme, `${fieldPath}.page`);
    if (def.left !== undefined) validateCell(def.left, theme, `${fieldPath}.left`);
    if (def.right !== undefined) validateCell(def.right, theme, `${fieldPath}.right`);
  } else {
    validateCell(def, theme, fieldPath);
  }
}

function validatePageEntry(entry: PageEntryConfig, theme: ThemeConfig, fieldPath: string, depth = 1): void {
  if (depth > 8) {
    throw new Error(`${fieldPath} exceeds maximum page nesting depth (8).`);
  }
  if (!isPlainObject(entry)) {
    throw new Error(`${fieldPath} must be a page entry object.`);
  }
  validateRepeatValue(entry.repeat, `${fieldPath}.repeat`);
  validateLetBlock(entry.let, `${fieldPath}.let`);
  if (entry.count !== undefined && (!Number.isInteger(entry.count) || entry.count < 1 || entry.count > 200)) {
    throw new Error(`${fieldPath}.count must be an integer between 1 and 200.`);
  }

  if (entry.items !== undefined) {
    if (!Array.isArray(entry.items) || entry.items.length === 0) {
      throw new Error(`${fieldPath}.items must be a non-empty array.`);
    }
    entry.items.forEach((sub, j) => validatePageEntry(sub, theme, `${fieldPath}.items[${j}]`, depth + 1));
    return;
  }

  if (entry.use !== undefined) {
    if (typeof entry.use !== "string" || !entry.use.trim()) {
      throw new Error(`${fieldPath}.use must be a non-empty component name.`);
    }
    validateWithBlock(entry.with, `${fieldPath}.with`);
    return;
  }

  const hasSingle = entry.page !== undefined;
  const hasSpread = entry.left !== undefined || entry.right !== undefined;
  if (!hasSingle && !hasSpread) {
    throw new Error(`${fieldPath} must define "page", "left"/"right", "use", or "items".`);
  }
  if (hasSingle && hasSpread) {
    throw new Error(`${fieldPath} cannot define both "page" and "left"/"right".`);
  }
  if (entry.page !== undefined) validateCell(entry.page, theme, `${fieldPath}.page`);
  if (entry.left !== undefined) validateCell(entry.left, theme, `${fieldPath}.left`);
  if (entry.right !== undefined) validateCell(entry.right, theme, `${fieldPath}.right`);
}

function validatePages(pages: PageEntryConfig[], theme: ThemeConfig): void {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error("pages must be a non-empty array.");
  }
  pages.forEach((entry, idx) => validatePageEntry(entry, theme, `pages[${idx}]`));
}

export function defaultPages(): PageEntryConfig[] {
  return [
    {
      name: "Cover",
      anchor: "cover",
      page: {
        texts: [
          { text: "{{ calendar.year }}", x_align: 0, y_align: 0.32, font_size: 32, font_weight: "bold", text_color: "accent" },
          { text: "Journal", x_align: 0, y_align: 0.44, font_size: 16, font_weight: "bold", text_color: "ink" },
        ],
      },
    },
  ];
}

export interface ResolveConfigOptions {
  stdComponents?: Record<string, ComponentDefConfig>;
}

export function resolveConfig(
  raw: RawJournalConfig = {},
  options: ResolveConfigOptions = {},
): JournalConfig {
  const startDateRaw = raw.calendar?.start_date;
  const endDateRaw = raw.calendar?.end_date;

  if ((startDateRaw !== undefined) !== (endDateRaw !== undefined)) {
    throw new Error("Specify both calendar.start_date and calendar.end_date, or omit both to generate the full year.");
  }

  let startDate: string;
  let endDate: string;
  let year: number;

  if (startDateRaw !== undefined && endDateRaw !== undefined) {
    const s = validateIsoDate(startDateRaw, "calendar.start_date");
    const e = validateIsoDate(endDateRaw, "calendar.end_date");
    if (e.getTime() < s.getTime()) {
      throw new Error(`calendar.end_date (${endDateRaw}) must be on or after calendar.start_date (${startDateRaw}).`);
    }
    startDate = startDateRaw;
    endDate = endDateRaw;
    year = raw.calendar?.year ?? s.getUTCFullYear();
  } else {
    year = raw.calendar?.year ?? new Date().getUTCFullYear();
    startDate = `${year}-01-01`;
    endDate = `${year}-12-31`;
  }

  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw new Error(`Invalid calendar.year: ${String(year)}. Expected integer between 1900 and 2100.`);
  }

  const weekStart: WeekStart = raw.calendar?.week_start ?? "monday";
  if (weekStart !== "monday" && weekStart !== "sunday") {
    throw new Error(`Invalid calendar.week_start: "${String(weekStart)}". Expected "monday" or "sunday".`);
  }

  const monthNames = normalizeCalendarNameMap(
    raw.calendar?.month_names,
    DEFAULT_MONTH_NAMES,
    1,
    12,
    "calendar.month_names",
  );
  const monthShort = normalizeCalendarNameMap(
    raw.calendar?.month_short,
    DEFAULT_MONTH_SHORT,
    1,
    12,
    "calendar.month_short",
  );
  const dayShort = normalizeCalendarNameMap(
    raw.calendar?.day_short,
    DEFAULT_DAY_SHORT,
    0,
    6,
    "calendar.day_short",
  );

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
  const patternFit: PatternFit = raw.grid?.pattern_fit ?? "tile";
  if (!VALID_PATTERN_FITS.has(patternFit)) {
    throw new Error(`Invalid grid.pattern_fit: "${String(patternFit)}". Expected tile, snap, or center.`);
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

  const stdComponents = options.stdComponents ?? getStdComponents();
  const userComponents = raw.components ?? {};
  if (!isPlainRecord(userComponents)) {
    throw new Error("components must be a map of component definitions.");
  }
  const components: Record<string, ComponentDefConfig> = {
    ...stdComponents,
    ...userComponents,
  };
  for (const [compName, compDef] of Object.entries(components)) {
    validateComponentDef(compDef, theme, `components["${compName}"]`);
  }

  const vars = raw.vars ?? {};
  if (!isPlainRecord(vars)) {
    throw new Error("vars must be a key-value map.");
  }

  const pages = (raw.pages as PageEntryConfig[] | undefined) ?? defaultPages();
  validatePages(pages, theme);

  return {
    vars,
    calendar: {
      year,
      start_date: startDate,
      end_date: endDate,
      week_start: weekStart,
      month_names: monthNames,
      month_short: monthShort,
      day_short: dayShort,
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
      pattern_fit: patternFit,
    },
    theme,
    goodnotes: {
      hyperlinks: raw.goodnotes?.hyperlinks ?? true,
      bookmarks: raw.goodnotes?.bookmarks ?? true,
    },
    components,
    pages,
  };
}
