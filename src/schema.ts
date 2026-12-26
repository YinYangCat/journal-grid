export type WeekStart = "monday" | "sunday";
export type PaperPreset = "hobonichi-weeks" | "b6-slim" | "a5" | "custom";
export type PageMode = "single" | "spread";
export type GridStyle = "square" | "dot" | "lined" | "blank";

export type BlockScope = "any" | "monthly" | "weekly";
export type BlockType =
  | "cover"
  | "header"
  | "yearly_overview"
  | "month_grid"
  | "table"
  | "week_days"
  | "mini_calendar"
  | "checklist"
  | "grid";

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
  color?: string; // alias for bg_color
  bg_color?: string; // 6-digit hex circle/badge background
  text_color?: string; // 6-digit hex text color on badge
  calendar_name?: string; // optional source calendar label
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
  start_date?: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD
  week_start: WeekStart;
  month_names: string[];
  month_short_names: string[];
  day_short_names: string[]; // Indexed 0=Sun .. 6=Sat
  weekend_days: number[]; // Indexed 0=Sun .. 6=Sat
  events: CalendarEventConfig[];
  calendars: CalendarLegendConfig[];
  ics: CalendarIcsSourceConfig[];
}

export type TableLabelOrientation = "horizontal" | "vertical";
export type TextAlign = "left" | "center" | "right";
export type TextStyle = "normal" | "bold" | "italic" | "bold_italic";
export type BorderStyle = "none" | "thin" | "thick";
export type BorderConfig =
  | BorderStyle
  | {
      left?: BorderStyle;
      right?: BorderStyle;
      top?: BorderStyle;
      bottom?: BorderStyle;
    };

export interface TableRowObjectConfig {
  name: string;
  height?: number;
  border?: BorderConfig;
  bg_color?: string;
  text_align?: TextAlign;
  text_color?: string;
  text_style?: TextStyle;
}

export type TableRowsConfig =
  | "days_of_month"
  | "days_of_week"
  | Array<string | TableRowObjectConfig>
  | number;

export interface TableColumnObjectConfig {
  name: string;
  width?: number;
  label?: TableLabelOrientation;
  border?: BorderConfig;
  bg_color?: string;
  text_align?: TextAlign;
  text_color?: string;
  text_style?: TextStyle;
  columns?: TableColumnEntryConfig[];
}

export type TableColumnEntryConfig = string | TableColumnObjectConfig;

export type TableColumnsConfig = "days_of_week" | TableColumnEntryConfig[] | number;

export interface LeafBlockConfig {
  block: BlockType;
  size?: string; // e.g. "1fr", "2fr", "25mm"
  title?: string;
  subtitle?: string;
  right?: string;
  badge?: string;
  show_year?: boolean;
  show_meta?: boolean; // for cover footer (date range & paper specs)
  link_to?: "overview" | "month" | "weeks";
  next_link?: "weeks";
  columns?: number | TableColumnsConfig;
  rows?: number | TableRowsConfig;
  row_label?: string; // header text for left label column (default "DAY" for calendar rows)
  row_label_width?: string; // e.g. "11mm"
  header_height?: string; // e.g. "18mm"
  half?: "left" | "right" | "full"; // for month_grid
  style?: GridStyle; // for grid
  spacing_mm?: number; // for grid
  pitch_mm?: number; // legacy alias for spacing_mm
  border?: boolean; // for grid
}

export interface ContainerNodeConfig {
  row?: true;
  col?: true;
  size?: string;
  gap?: string; // e.g. "4mm"
  items: LayoutNodeConfig[];
}

export type LayoutNodeConfig = LeafBlockConfig | ContainerNodeConfig;

export interface PageTemplateConfig {
  name?: string;
  count?: number;
  page?: LayoutNodeConfig[];
  left?: LayoutNodeConfig[];
  right?: LayoutNodeConfig[];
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

export const BLOCK_SCOPE: Record<BlockType, BlockScope> = {
  cover: "any",
  header: "any",
  yearly_overview: "any",
  month_grid: "monthly",
  table: "any",
  week_days: "weekly",
  mini_calendar: "weekly",
  checklist: "any",
  grid: "any",
};

export const ALLOWED_TOKENS: Record<BlockScope, Set<string>> = {
  any: new Set(["year", "date_range", "page_index", "page_total"]),
  monthly: new Set([
    "year",
    "date_range",
    "page_index",
    "page_total",
    "month_name",
    "month_short",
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
  ]),
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SIZE_RE = /^(\d+(?:\.\d+)?)(mm|fr)$/;
const MM_RE = /^(\d+(?:\.\d+)?)mm$/;
const TOKEN_RE = /\{\{([a-zA-Z0-9_]+)\}\}/g;
const VALID_GRID_STYLES = new Set<GridStyle>(["square", "dot", "lined", "blank"]);
const VALID_BORDER_STYLES = new Set<BorderStyle>(["none", "thin", "thick"]);
const VALID_TEXT_ALIGNS = new Set<TextAlign>(["left", "center", "right"]);
const VALID_TEXT_STYLES = new Set<TextStyle>(["normal", "bold", "italic", "bold_italic"]);

function assertTextFormatting(obj: Record<string, unknown>, field: string): void {
  if (obj.text_align !== undefined && !VALID_TEXT_ALIGNS.has(obj.text_align as TextAlign)) {
    throw new Error(`Invalid config: "${field}.text_align" must be "left", "center", or "right".`);
  }
  if (obj.text_color !== undefined) {
    assertHexColor(obj.text_color, `${field}.text_color`);
  }
  if (obj.text_style !== undefined && !VALID_TEXT_STYLES.has(obj.text_style as TextStyle)) {
    throw new Error(
      `Invalid config: "${field}.text_style" must be "normal", "bold", "italic", or "bold_italic".`,
    );
  }
}

export interface NormalizedBorders {
  left: BorderStyle | null;
  right: BorderStyle | null;
  top: BorderStyle | null;
  bottom: BorderStyle | null;
}

export function normalizeBorderConfig(raw: unknown, field: string): NormalizedBorders {
  if (raw === undefined) {
    return { left: null, right: null, top: null, bottom: null };
  }
  if (typeof raw === "string") {
    if (!VALID_BORDER_STYLES.has(raw as BorderStyle)) {
      throw new Error(
        `Invalid config: "${field}" must be "none", "thin", "thick", or { left, right, top, bottom }.`,
      );
    }
    const s = raw as BorderStyle;
    return { left: s, right: s, top: s, bottom: s };
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(
      `Invalid config: "${field}" must be "none", "thin", "thick", or { left, right, top, bottom }.`,
    );
  }
  const obj = raw as Record<string, unknown>;
  const out: NormalizedBorders = { left: null, right: null, top: null, bottom: null };
  for (const side of ["left", "right", "top", "bottom"] as const) {
    if (obj[side] !== undefined) {
      if (typeof obj[side] !== "string" || !VALID_BORDER_STYLES.has(obj[side] as BorderStyle)) {
        throw new Error(
          `Invalid config: "${field}.${side}" must be "none", "thin", or "thick".`,
        );
      }
      out[side] = obj[side] as BorderStyle;
    }
  }
  return out;
}

export interface ParsedSize {
  unit: "mm" | "fr";
  value: number;
}

export function parseSize(raw: string, field: string): ParsedSize {
  const m = SIZE_RE.exec(raw.trim());
  if (!m) {
    throw new Error(
      `Invalid config: "${field}" must be "<number>mm" or "<number>fr" (got ${JSON.stringify(raw)}).`,
    );
  }
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid config: "${field}" must be greater than 0.`);
  }
  return { unit: m[2] as "mm" | "fr", value };
}

export function parseGapMm(raw: string | undefined, field: string): number {
  if (raw === undefined) return 2;
  const m = MM_RE.exec(raw.trim());
  if (!m) {
    throw new Error(`Invalid config: "${field}" must be "<number>mm" (got ${JSON.stringify(raw)}).`);
  }
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid config: "${field}" must be >= 0mm.`);
  }
  return value;
}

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

function assertHexColor(value: unknown, field: string): string {
  if (typeof value !== "string" || !HEX_COLOR_RE.test(value)) {
    throw new Error(
      `Invalid config: "${field}" must be a 6-digit hex color like "#262626" (got ${JSON.stringify(value)}).`,
    );
  }
  return value;
}

function assertIsoDate(value: unknown, field: string): string {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) {
    throw new Error(`Invalid config: "${field}" must be YYYY-MM-DD (got ${JSON.stringify(value)}).`);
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

function validateTokens(text: string | undefined, scope: BlockScope, field: string): void {
  if (!text) return;
  const allowed = ALLOWED_TOKENS[scope];
  for (const match of text.matchAll(TOKEN_RE)) {
    const token = match[1]!;
    if (!allowed.has(token)) {
      throw new Error(
        `Invalid config: unknown token "{{${token}}}" in "${field}" (allowed here: ${[...allowed].join(", ")}).`,
      );
    }
  }
}

function scopeAllows(current: BlockScope, required: BlockScope): boolean {
  if (required === "any") return true;
  if (required === "monthly") return current === "monthly" || current === "weekly";
  return current === "weekly";
}

function defaultSizeForNode(node: Record<string, unknown>): string {
  if (node.block === "header") return "7.5mm";
  return "1fr";
}

function validateNodeList(
  nodes: unknown,
  scope: BlockScope,
  axis: "col" | "row",
  depth: number,
  maxMm: number,
  field: string,
): LayoutNodeConfig[] {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new Error(`Invalid config: "${field}" must be a non-empty array of blocks.`);
  }

  let fixedSumMm = 0;

  for (let i = 0; i < nodes.length; i++) {
    const raw = nodes[i] as Record<string, unknown> | null;
    const nodeField = `${field}[${i}]`;
    if (!raw || typeof raw !== "object") {
      throw new Error(`Invalid config: "${nodeField}" must be an object.`);
    }

    const isRow = "row" in raw;
    const isCol = "col" in raw;
    if (isRow || isCol) {
      if (depth >= 2) {
        throw new Error(
          `Invalid config: "${nodeField}" exceeds maximum container nesting depth (2 levels: page -> row/col -> block).`,
        );
      }
      if (isRow && isCol) {
        throw new Error(`Invalid config: "${nodeField}" cannot set both "row" and "col".`);
      }
      const sizeStr = raw.size !== undefined ? String(raw.size) : "1fr";
      const parsed = parseSize(sizeStr, `${nodeField}.size`);
      if (parsed.unit === "mm") fixedSumMm += parsed.value;
      const gapMm = parseGapMm(raw.gap !== undefined ? String(raw.gap) : undefined, `${nodeField}.gap`);
      const childAxis = isRow ? "row" : "col";
      const childMaxMm =
        childAxis === axis
          ? parsed.unit === "mm"
            ? parsed.value
            : maxMm
          : maxMm;
      validateNodeList(raw.items, scope, childAxis, depth + 1, childMaxMm - gapMm, `${nodeField}.items`);
      continue;
    }

    const blockType = raw.block as BlockType;
    if (typeof blockType !== "string" || !(blockType in BLOCK_SCOPE)) {
      throw new Error(
        `Invalid config: unknown "${nodeField}.block" ${JSON.stringify(raw.block)} (valid blocks: ${Object.keys(BLOCK_SCOPE).join(", ")}).`,
      );
    }

    const requiredScope = BLOCK_SCOPE[blockType];
    if (!scopeAllows(scope, requiredScope)) {
      throw new Error(
        `Invalid config: "${nodeField}" uses block "${blockType}" which requires a "${requiredScope}" repeat loop.`,
      );
    }

    const sizeStr = raw.size !== undefined ? String(raw.size) : defaultSizeForNode(raw);
    const parsed = parseSize(sizeStr, `${nodeField}.size`);
    if (parsed.unit === "mm") fixedSumMm += parsed.value;

    validateTokens(raw.title as string | undefined, scope, `${nodeField}.title`);
    validateTokens(raw.subtitle as string | undefined, scope, `${nodeField}.subtitle`);
    validateTokens(raw.right as string | undefined, scope, `${nodeField}.right`);
    validateTokens(raw.badge as string | undefined, scope, `${nodeField}.badge`);

    if (blockType === "grid" && raw.style !== undefined && !VALID_GRID_STYLES.has(raw.style as GridStyle)) {
      throw new Error(`Invalid config: invalid "${nodeField}.style" ${JSON.stringify(raw.style)}.`);
    }
    if (blockType === "grid" && (raw.spacing_mm !== undefined || raw.pitch_mm !== undefined)) {
      const val = raw.spacing_mm ?? raw.pitch_mm;
      assertPositiveNumber(val, `${nodeField}.spacing_mm`);
    }
    if (blockType === "yearly_overview" && raw.columns !== undefined) {
      const cols = assertPositiveNumber(raw.columns, `${nodeField}.columns`);
      if (!Number.isInteger(cols) || cols > 6) {
        throw new Error(`Invalid config: "${nodeField}.columns" must be an integer 1..6.`);
      }
    }
    if (blockType === "checklist" && raw.rows !== undefined) {
      assertPositiveNumber(raw.rows, `${nodeField}.rows`);
    }
    if (blockType === "table") {
      const r = raw.rows;
      if (r === "days_of_month") {
        if (!scopeAllows(scope, "monthly")) {
          throw new Error(
            `Invalid config: "${nodeField}.rows" = "days_of_month" requires a "monthly" repeat loop.`,
          );
        }
      } else if (r === "days_of_week") {
        if (!scopeAllows(scope, "weekly")) {
          throw new Error(
            `Invalid config: "${nodeField}.rows" = "days_of_week" requires a "weekly" repeat loop.`,
          );
        }
      } else if (typeof r === "number") {
        assertPositiveNumber(r, `${nodeField}.rows`);
      } else if (Array.isArray(r)) {
        if (r.length === 0) {
          throw new Error(`Invalid config: "${nodeField}.rows" array must not be empty.`);
        }
        for (let ri = 0; ri < r.length; ri++) {
          const rowEntry = r[ri] as Record<string, unknown> | string | null;
          const rf = `${nodeField}.rows[${ri}]`;
          if (typeof rowEntry === "string") continue;
          if (!rowEntry || typeof rowEntry !== "object") {
            throw new Error(`Invalid config: "${rf}" must be a string or row object.`);
          }
          if (typeof rowEntry.name !== "string") {
            throw new Error(`Invalid config: "${rf}.name" must be a string.`);
          }
          if (rowEntry.height !== undefined) {
            const h = assertPositiveNumber(rowEntry.height, `${rf}.height`);
            if (h > 6) {
              throw new Error(`Invalid config: "${rf}.height" must be between 0 and 6.`);
            }
          }
          if (rowEntry.border !== undefined) {
            normalizeBorderConfig(rowEntry.border, `${rf}.border`);
          }
          if (rowEntry.bg_color !== undefined) {
            assertHexColor(rowEntry.bg_color, `${rf}.bg_color`);
          }
          assertTextFormatting(rowEntry, rf);
        }
      } else {
        throw new Error(
          `Invalid config: "${nodeField}.rows" must be "days_of_month", "days_of_week", a positive number, or a list of row labels.`,
        );
      }

      const c = raw.columns;
      if (c === "days_of_week") {
        if (!scopeAllows(scope, "weekly")) {
          throw new Error(
            `Invalid config: "${nodeField}.columns" = "days_of_week" requires a "weekly" repeat loop.`,
          );
        }
      } else if (typeof c === "number") {
        const colCount = assertPositiveNumber(c, `${nodeField}.columns`);
        if (!Number.isInteger(colCount) || colCount > 24) {
          throw new Error(`Invalid config: "${nodeField}.columns" must be an integer 1..24.`);
        }
      } else if (Array.isArray(c) && c.length > 0) {
        const validateColumnEntries = (entries: unknown[], cfBase: string, depth: number): void => {
          if (depth > 6) {
            throw new Error(`Invalid config: "${cfBase}" exceeds maximum column nesting depth (6).`);
          }
          for (let ci = 0; ci < entries.length; ci++) {
            const entry = entries[ci] as Record<string, unknown> | string | null;
            const cf = `${cfBase}[${ci}]`;
            if (typeof entry === "string") continue;
            if (!entry || typeof entry !== "object") {
              throw new Error(`Invalid config: "${cf}" must be a string or column object.`);
            }
            if (typeof entry.name !== "string") {
              throw new Error(`Invalid config: "${cf}.name" must be a string.`);
            }
            if (entry.border !== undefined) {
              normalizeBorderConfig(entry.border, `${cf}.border`);
            }
            if (entry.bg_color !== undefined) {
              assertHexColor(entry.bg_color, `${cf}.bg_color`);
            }
            assertTextFormatting(entry, cf);
            if (
              entry.label !== undefined &&
              entry.label !== "horizontal" &&
              entry.label !== "vertical"
            ) {
              throw new Error(
                `Invalid config: "${cf}.label" must be "horizontal" or "vertical".`,
              );
            }
            if (entry.columns !== undefined) {
              if (!Array.isArray(entry.columns) || entry.columns.length === 0) {
                throw new Error(`Invalid config: "${cf}.columns" must be a non-empty array.`);
              }
              validateColumnEntries(entry.columns, `${cf}.columns`, depth + 1);
            } else {
              if (entry.width !== undefined) {
                const w = assertPositiveNumber(entry.width, `${cf}.width`);
                if (w > 6) {
                  throw new Error(`Invalid config: "${cf}.width" must be between 0 and 6.`);
                }
              }
            }
          }
        };
        validateColumnEntries(c, `${nodeField}.columns`, 1);
      } else {
        throw new Error(
          `Invalid config: "${nodeField}.columns" must be "days_of_week" or a non-empty array of columns/groups/spacers.`,
        );
      }

      if (raw.row_label_width !== undefined) {
        parseGapMm(String(raw.row_label_width), `${nodeField}.row_label_width`);
      }
      if (raw.header_height !== undefined) {
        parseGapMm(String(raw.header_height), `${nodeField}.header_height`);
      }
    }
  }

  if (fixedSumMm > maxMm + 0.5) {
    throw new Error(
      `Invalid config: fixed sizes in "${field}" total ${fixedSumMm.toFixed(1)}mm, which exceeds the available ${maxMm.toFixed(1)}mm.`,
    );
  }

  return nodes as LayoutNodeConfig[];
}

function validatePageTemplate(
  entry: Record<string, unknown>,
  scope: BlockScope,
  availW: number,
  availH: number,
  field: string,
): void {
  validateTokens(entry.name as string | undefined, scope, `${field}.name`);
  if (entry.count !== undefined) {
    assertNonNegativeNumber(entry.count, `${field}.count`);
  }
  const hasSingle = entry.page !== undefined;
  const hasSpread = entry.left !== undefined || entry.right !== undefined;
  if (!hasSingle && !hasSpread) {
    throw new Error(`Invalid config: "${field}" must define either "page" or "left"/"right".`);
  }
  if (hasSingle && hasSpread) {
    throw new Error(`Invalid config: "${field}" cannot define both "page" and "left"/"right".`);
  }
  if (hasSingle) {
    validateNodeList(entry.page, scope, "col", 1, availH, `${field}.page`);
  } else {
    if (!entry.left || !entry.right) {
      throw new Error(`Invalid config: "${field}" must define both "left" and "right" for a 2-page spread.`);
    }
    validateNodeList(entry.left, scope, "col", 1, availH, `${field}.left`);
    validateNodeList(entry.right, scope, "col", 1, availH, `${field}.right`);
  }
  void availW;
}

function validatePages(
  rawPages: unknown,
  availW: number,
  availH: number,
): PageEntryConfig[] {
  if (!Array.isArray(rawPages) || rawPages.length === 0) {
    throw new Error(`Invalid config: "pages" must be a non-empty array.`);
  }

  for (let i = 0; i < rawPages.length; i++) {
    const entry = rawPages[i] as Record<string, unknown> | null;
    const field = `pages[${i}]`;
    if (!entry || typeof entry !== "object") {
      throw new Error(`Invalid config: "${field}" must be an object.`);
    }

    const repeat = entry.repeat;
    if (repeat === undefined) {
      validatePageTemplate(entry, "any", availW, availH, field);
    } else if (repeat === "weekly") {
      validatePageTemplate(entry, "weekly", availW, availH, field);
    } else if (repeat === "monthly") {
      if (entry.items !== undefined) {
        if (!Array.isArray(entry.items) || entry.items.length === 0) {
          throw new Error(`Invalid config: "${field}.items" must be a non-empty array.`);
        }
        for (let j = 0; j < entry.items.length; j++) {
          const child = entry.items[j] as Record<string, unknown> | null;
          const childField = `${field}.items[${j}]`;
          if (!child || typeof child !== "object") {
            throw new Error(`Invalid config: "${childField}" must be an object.`);
          }
          if (child.repeat === "weekly") {
            validatePageTemplate(child, "weekly", availW, availH, childField);
          } else if (child.repeat === undefined) {
            validatePageTemplate(child, "monthly", availW, availH, childField);
          } else {
            throw new Error(
              `Invalid config: "${childField}.repeat" must be "weekly" or omitted inside a monthly loop.`,
            );
          }
        }
      } else {
        validatePageTemplate(entry, "monthly", availW, availH, field);
      }
    } else {
      throw new Error(
        `Invalid config: "${field}.repeat" must be "monthly" or "weekly" (got ${JSON.stringify(repeat)}).`,
      );
    }
  }

  return rawPages as PageEntryConfig[];
}

export function defaultPages(gridStyle: GridStyle): PageEntryConfig[] {
  return [
    {
      name: "Cover",
      page: [
        {
          block: "cover",
          title: "Weekly Journal",
          subtitle: "Hobonichi-Style Block Edition",
          show_year: true,
          size: "1fr",
        },
      ],
    },
    {
      name: "{{year}} Overview",
      page: [
        { block: "header", title: "{{year}} Overview", right: "Tap a month" },
        { block: "yearly_overview", columns: 3, size: "1fr" },
      ],
    },
    {
      repeat: "monthly",
      items: [
        {
          name: "{{month_name}} {{year}} — Tracker",
          left: [
            {
              block: "header",
              title: "{{month_name}} {{year}}",
              link_to: "overview",
              next_link: "weeks",
            },
            {
              block: "table",
              rows: "days_of_month",
              size: "1fr",
              columns: [
                {
                  name: "Good Habits",
                  label: "vertical",
                  border: { right: "thick" },
                  columns: [
                    { name: "Sleep", width: 2, label: "horizontal" },
                    "Exercise",
                    "Deep Work",
                    "Read",
                  ],
                },
                {
                  name: "Bad Habits",
                  label: "vertical",
                  columns: ["Late Night", "Junk Food", "Scroll"],
                },
              ],
            },
          ],
          right: [
            { block: "header", title: "{{month_name}} Focus", right: "Monthly Tracker" },
            { block: "checklist", title: "TOP PRIORITIES", rows: 4, size: "38mm" },
            { block: "grid", title: "NOTES & REFLECTION", style: gridStyle, size: "1fr" },
          ],
        },
        {
          repeat: "weekly",
          name: "W{{iso_week}} ({{week_range}})",
          left: [
            {
              block: "header",
              title: "{{month_short}} {{year}} · {{week_range}}",
              badge: "W{{iso_week}}",
              link_to: "month",
            },
            { block: "week_days", size: "1fr" },
            {
              row: true,
              size: "25mm",
              gap: "4mm",
              items: [
                { block: "mini_calendar", size: "32mm" },
                { block: "grid", title: "WEEKLY FOCUS", style: "lined", border: false, size: "1fr" },
              ],
            },
          ],
          right: [
            { block: "header", title: "Notes & Tasks", link_to: "overview" },
            { block: "grid", style: gridStyle, size: "1fr" },
          ],
        },
      ],
    },
    {
      name: "Notes",
      count: 4,
      page: [
        {
          block: "header",
          title: "Notes",
          right: "{{page_index}} / {{page_total}}",
          link_to: "overview",
        },
        { block: "grid", style: gridStyle, size: "1fr" },
      ],
    },
  ];
}

export function resolveConfig(raw: DeepPartial<JournalConfig> = {}): JournalConfig {
  if (!raw || typeof raw !== "object") {
    throw new Error(`Invalid config: root document must be an object.`);
  }

  const year = raw.calendar?.year ?? new Date().getUTCFullYear() + 1;
  if (!Number.isInteger(year) || year < 1900 || year > 2999) {
    throw new Error(`Invalid config: "calendar.year" must be an integer between 1900 and 2999.`);
  }

  const startDate =
    raw.calendar?.start_date !== undefined
      ? assertIsoDate(raw.calendar.start_date, "calendar.start_date")
      : `${year}-01-01`;
  const endDate =
    raw.calendar?.end_date !== undefined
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
  if (!Array.isArray(monthNames) || monthNames.length !== 12) {
    throw new Error(`Invalid config: "calendar.month_names" must have 12 entries.`);
  }

  const monthShortNames = raw.calendar?.month_short_names ?? DEFAULT_MONTH_SHORT_NAMES;
  if (!Array.isArray(monthShortNames) || monthShortNames.length !== 12) {
    throw new Error(`Invalid config: "calendar.month_short_names" must have 12 entries.`);
  }

  const dayShortNames = raw.calendar?.day_short_names ?? DEFAULT_DAY_SHORT_NAMES;
  if (!Array.isArray(dayShortNames) || dayShortNames.length !== 7) {
    throw new Error(`Invalid config: "calendar.day_short_names" must have 7 entries (Sun..Sat).`);
  }

  const weekendDays = raw.calendar?.weekend_days ?? [0, 6];
  if (!Array.isArray(weekendDays)) {
    throw new Error(`Invalid config: "calendar.weekend_days" must be an array of integers 0..6.`);
  }
  for (const d of weekendDays) {
    if (!Number.isInteger(d) || d < 0 || d > 6) {
      throw new Error(`Invalid config: "calendar.weekend_days" entries must be integers 0..6.`);
    }
  }

  const rawEvents = raw.calendar?.events ?? [];
  if (!Array.isArray(rawEvents)) {
    throw new Error(`Invalid config: "calendar.events" must be an array of { date, label, color? }.`);
  }
  const events: CalendarEventConfig[] = rawEvents.map((ev, i) => {
    const field = `calendar.events[${i}]`;
    if (!ev || typeof ev !== "object") {
      throw new Error(`Invalid config: "${field}" must be an object.`);
    }
    const date = assertIsoDate(ev.date, `${field}.date`);
    if (typeof ev.label !== "string" || ev.label.trim().length === 0) {
      throw new Error(`Invalid config: "${field}.label" must be a non-empty string.`);
    }
    const bgColor =
      ev.bg_color !== undefined
        ? assertHexColor(ev.bg_color, `${field}.bg_color`)
        : ev.color !== undefined
          ? assertHexColor(ev.color, `${field}.color`)
          : undefined;
    const textColor =
      ev.text_color !== undefined
        ? assertHexColor(ev.text_color, `${field}.text_color`)
        : undefined;
    return {
      date,
      label: ev.label.trim(),
      ...(bgColor ? { bg_color: bgColor, color: bgColor } : {}),
      ...(textColor ? { text_color: textColor } : {}),
      ...(typeof ev.calendar_name === "string" && ev.calendar_name.trim()
        ? { calendar_name: ev.calendar_name.trim() }
        : {}),
    };
  });

  const rawCalendars = raw.calendar?.calendars ?? [];
  const calendars: CalendarLegendConfig[] = Array.isArray(rawCalendars)
    ? rawCalendars.map((c, i) => ({
        name: String(c?.name ?? `Calendar ${i + 1}`),
        bg_color: assertHexColor(c?.bg_color ?? "#FDE2D8", `calendar.calendars[${i}].bg_color`),
        text_color: assertHexColor(c?.text_color ?? DEFAULT_THEME.ink, `calendar.calendars[${i}].text_color`),
      }))
    : [];

  const rawIcs = raw.calendar?.ics ?? [];
  if (!Array.isArray(rawIcs)) {
    throw new Error(`Invalid config: "calendar.ics" must be an array of { name, url, bg_color? }.`);
  }
  const defaultPastels = ["#FDE2D8", "#DBEAFE", "#DCFCE7", "#FEF3C7", "#EDE9FE", "#FCE7F3"];
  const ics: CalendarIcsSourceConfig[] = rawIcs.map((entry, i) => {
    const field = `calendar.ics[${i}]`;
    if (!entry || typeof entry !== "object") {
      throw new Error(`Invalid config: "${field}" must be an object.`);
    }
    const url = typeof entry.url === "string" ? entry.url.trim() : "";
    if (!/^https?:\/\//i.test(url)) {
      throw new Error(`Invalid config: "${field}.url" must be an http(s) URL.`);
    }
    const name =
      typeof entry.name === "string" && entry.name.trim()
        ? entry.name.trim()
        : `Calendar ${i + 1}`;
    const bgColor = assertHexColor(
      entry.bg_color ?? defaultPastels[i % defaultPastels.length]!,
      `${field}.bg_color`,
    );
    return { name, url, bg_color: bgColor };
  });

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

  const availW = widthMm - marginsMm.inner - marginsMm.outer;
  const availH = heightMm - marginsMm.top - marginsMm.bottom;
  if (availW < 20) {
    throw new Error(`Invalid config: horizontal margins leave less than 20mm printable width.`);
  }
  if (availH < 30) {
    throw new Error(`Invalid config: vertical margins leave less than 30mm printable height.`);
  }

  const pageMode = raw.paper?.page_mode ?? "single";
  if (pageMode !== "single" && pageMode !== "spread") {
    throw new Error(`Invalid config: "paper.page_mode" must be "single" or "spread".`);
  }

  const gridStyle = raw.grid?.style ?? "square";
  if (!VALID_GRID_STYLES.has(gridStyle)) {
    throw new Error(`Invalid config: invalid "grid.style" "${String(gridStyle)}".`);
  }

  const rawGrid = raw.grid as (DeepPartial<GridConfig> & { pitch_mm?: number }) | undefined;
  const spacingMm = assertPositiveNumber(
    rawGrid?.spacing_mm ?? rawGrid?.pitch_mm ?? 3.55,
    "grid.spacing_mm",
  );

  const theme: ThemeConfig = {
    font_family: raw.theme?.font_family ?? DEFAULT_THEME.font_family,
    ink: assertHexColor(raw.theme?.ink ?? DEFAULT_THEME.ink, "theme.ink"),
    muted: assertHexColor(raw.theme?.muted ?? DEFAULT_THEME.muted, "theme.muted"),
    accent: assertHexColor(raw.theme?.accent ?? DEFAULT_THEME.accent, "theme.accent"),
    saturday_accent: assertHexColor(
      raw.theme?.saturday_accent ?? DEFAULT_THEME.saturday_accent,
      "theme.saturday_accent",
    ),
    grid_line: assertHexColor(raw.theme?.grid_line ?? DEFAULT_THEME.grid_line, "theme.grid_line"),
    rule_line: assertHexColor(raw.theme?.rule_line ?? DEFAULT_THEME.rule_line, "theme.rule_line"),
    surface: assertHexColor(raw.theme?.surface ?? DEFAULT_THEME.surface, "theme.surface"),
    weekend_tint: assertHexColor(
      raw.theme?.weekend_tint ?? DEFAULT_THEME.weekend_tint,
      "theme.weekend_tint",
    ),
  };

  // Prevent calendar badge backgrounds from colliding with reserved day font colors (ink, Sat, Sun).
  const reservedTextColors = new Set([
    theme.ink.toUpperCase(),
    theme.accent.toUpperCase(),
    theme.saturday_accent.toUpperCase(),
  ]);
  for (let i = 0; i < events.length; i++) {
    const bg = events[i]!.bg_color;
    if (bg && reservedTextColors.has(bg.toUpperCase())) {
      throw new Error(
        `Invalid config: "calendar.events[${i}].bg_color" (${bg}) cannot use a reserved day font color (ink, Saturday, or Sunday accent).`,
      );
    }
  }
  for (let i = 0; i < calendars.length; i++) {
    const bg = calendars[i]!.bg_color;
    if (reservedTextColors.has(bg.toUpperCase())) {
      throw new Error(
        `Invalid config: "calendar.calendars[${i}].bg_color" (${bg}) cannot use a reserved day font color (ink, Saturday, or Sunday accent).`,
      );
    }
  }
  for (let i = 0; i < ics.length; i++) {
    const bg = ics[i]!.bg_color;
    if (reservedTextColors.has(bg.toUpperCase())) {
      throw new Error(
        `Invalid config: "calendar.ics[${i}].bg_color" (${bg}) cannot use a reserved day font color (ink, Saturday, or Sunday accent).`,
      );
    }
  }

  const goodnotes: GoodNotesConfig = {
    hyperlinks: raw.goodnotes?.hyperlinks ?? true,
    bookmarks: raw.goodnotes?.bookmarks ?? true,
  };

  const pages =
    raw.pages !== undefined
      ? validatePages(raw.pages, availW, availH)
      : defaultPages(gridStyle);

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
      events,
      calendars,
      ics,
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
      spacing_mm: spacingMm,
    },
    theme,
    goodnotes,
    pages,
  };
}
