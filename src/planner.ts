import { createCalendarFunctions, type CalendarRuntimeEvent } from "./cal-fns.js";
import { evaluateTemplate, type ExprEnv, type ExprValue } from "./expr.js";
import type { ImpositionPlan } from "./impose.js";
import {
  type BorderConfig,
  type BorderEdgeConfig,
  type BorderEdgeObjectConfig,
  type CellChildConfig,
  type CellConfig,
  type ComponentDefConfig,
  type ComponentUseChildConfig,
  type FontStyle,
  type FontWeight,
  type GridStyle,
  type JournalConfig,
  type MarginConfig,
  type MarginValue,
  type PageEntryConfig,
  type PaperConfig,
  type PatternFit,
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
  VALID_GRID_STYLES,
  VALID_PATTERN_FITS,
  parseDim,
  parseLengthMm,
  parseTrack,
  resolveBorderConfig,
  resolveColor,
  resolveMarginConfig,
  validateFontStyle,
  validateFontWeight,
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
  pattern_fit: PatternFit;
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

export interface PlanWarning {
  code: "grid_remainder";
  unit_anchor: string;
  pattern: GridStyle;
  spacing_mm: number;
  cell_width_mm: number;
  cell_height_mm: number;
  rem_x_mm: number;
  rem_y_mm: number;
  message: string;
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
  warnings?: PlanWarning[];
  imposition?: ImpositionPlan;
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
  pattern_fit: PatternFit;
  spacing_mm: number;
}

interface RuntimeContext {
  config: JournalConfig;
  baseVars: {
    vars: ExprValue;
    calendar: ExprValue;
    theme: ExprValue;
  };
}

const MAX_COMP_DEPTH = 16;
const ZERO_MARGIN: ResolvedMargin = { top: 0, right: 0, bottom: 0, left: 0 };
const NO_BORDER: ResolvedBorder = {
  top: { ...NO_BORDER_EDGE },
  right: { ...NO_BORDER_EDGE },
  bottom: { ...NO_BORDER_EDGE },
  left: { ...NO_BORDER_EDGE },
};

// ---- Pure UTC Date Helpers (exported for tests & web/main.ts) ----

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

// ---- Expression & Scope Helpers ----

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function toExprValue(val: unknown): ExprValue {
  if (val === undefined || val === null) return null;
  if (typeof val === "number" || typeof val === "string" || typeof val === "boolean") {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(toExprValue);
  }
  if (typeof val === "object") {
    const out: { [key: string]: ExprValue } = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = toExprValue(v);
    }
    return out;
  }
  return String(val);
}

function evalVal(raw: unknown, env: ExprEnv): ExprValue {
  if (typeof raw === "string") {
    return evaluateTemplate(raw, env);
  }
  return toExprValue(raw);
}

function evalString(raw: unknown, env: ExprEnv): string {
  const v = evalVal(raw, env);
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

function evalNonNegInt(raw: unknown, env: ExprEnv, fieldPath: string): number {
  const v = evalVal(raw, env);
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) {
    throw new Error(`${fieldPath} must evaluate to a non-negative integer, got ${JSON.stringify(v)}.`);
  }
  return v;
}

function evalLet(letBlock: Record<string, unknown> | undefined, env: ExprEnv): ExprEnv {
  if (!letBlock) return env;
  const entries = Object.entries(letBlock);
  if (entries.length === 0) return env;
  let curVars = { ...env.vars };
  let curEnv: ExprEnv = { vars: curVars, fns: env.fns };
  for (const [k, v] of entries) {
    const resolved = evalVal(v, curEnv);
    curVars = { ...curVars, [k]: resolved };
    curEnv = { vars: curVars, fns: env.fns };
  }
  return curEnv;
}

function withVars(env: ExprEnv, extra: Record<string, ExprValue>): ExprEnv {
  return {
    vars: { ...env.vars, ...extra },
    fns: env.fns,
  };
}

function evalOptNumber(raw: number | string | undefined, env: ExprEnv, fieldPath: string): number | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return undefined;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`${fieldPath} must evaluate to a finite number, got ${JSON.stringify(v)}.`);
  }
  return v;
}

function evalOptAlign(raw: number | string | undefined, env: ExprEnv, fieldPath: string): number | undefined {
  const n = evalOptNumber(raw, env, fieldPath);
  if (n !== undefined && (n < 0 || n > 1)) {
    throw new Error(`${fieldPath} must be in [0, 1], got ${n}.`);
  }
  return n;
}

function evalOptTextColor(
  raw: string | undefined,
  env: ExprEnv,
  theme: ThemeConfig,
  fieldPath: string,
): string | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return undefined;
  return resolveColor(String(v), theme, fieldPath);
}

function evalOptBgColor(
  raw: string | null | undefined,
  env: ExprEnv,
  theme: ThemeConfig,
  fieldPath: string,
): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const v = evalVal(raw, env);
  if (v === null || v === "") return null;
  return resolveColor(String(v), theme, fieldPath) ?? null;
}

function evalOptPattern(
  raw: GridStyle | string | undefined,
  env: ExprEnv,
  fieldPath: string,
): GridStyle | null | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return null;
  const s = String(v) as GridStyle;
  if (!VALID_GRID_STYLES.has(s)) {
    throw new Error(`${fieldPath} ("${s}") must be square, dot, lined, or blank.`);
  }
  return s;
}

function evalOptPatternFit(
  raw: PatternFit | string | undefined,
  env: ExprEnv,
  fieldPath: string,
): PatternFit | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return undefined;
  const s = String(v) as PatternFit;
  if (!VALID_PATTERN_FITS.has(s)) {
    throw new Error(`${fieldPath} ("${s}") must be tile, snap, or center.`);
  }
  return s;
}

function evalOptFontWeight(
  raw: FontWeight | string | undefined,
  env: ExprEnv,
  fieldPath: string,
): FontWeight | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return undefined;
  const fw = v as FontWeight;
  validateFontWeight(fw, fieldPath);
  return fw;
}

function evalOptFontStyle(
  raw: FontStyle | string | undefined,
  env: ExprEnv,
  fieldPath: string,
): FontStyle | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return undefined;
  const fs = String(v) as FontStyle;
  validateFontStyle(fs, fieldPath);
  return fs;
}

function evalOptTextStyle(
  raw: TextStyle | string | undefined,
  env: ExprEnv,
): TextStyle | undefined {
  if (raw === undefined) return undefined;
  const v = evalVal(raw, env);
  if (v === null || v === "") return undefined;
  return String(v) as TextStyle;
}

function evalOptMargin(
  raw: MarginConfig | undefined,
  env: ExprEnv,
  side: "left" | "right",
  fieldPath: string,
): ResolvedMargin | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === "number" || typeof raw === "string") {
    const v = evalVal(raw, env);
    if (v === null || v === "") return { ...ZERO_MARGIN };
    return resolveMarginConfig(v as MarginValue, fieldPath, side);
  }
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a number, length string, or margin object.`);
  }
  const evaluated: Record<string, MarginValue> = {};
  for (const key of ["top", "right", "bottom", "left", "x", "y", "inner", "outer"] as const) {
    if (raw[key] !== undefined) {
      const v = evalVal(raw[key], env);
      if (v !== null && v !== "") {
        evaluated[key] = v as MarginValue;
      }
    }
  }
  return resolveMarginConfig(evaluated as MarginConfig, fieldPath, side);
}

function evalBorderEdgeRaw(raw: BorderEdgeConfig, env: ExprEnv): BorderEdgeConfig {
  if (typeof raw === "string") {
    const v = evalVal(raw, env);
    return v === null || v === "" ? "none" : String(v);
  }
  if (isPlainRecord(raw)) {
    const obj = raw as BorderEdgeObjectConfig;
    const out: BorderEdgeObjectConfig = {};
    if (obj.style !== undefined) {
      const v = evalVal(obj.style, env);
      if (v !== null && v !== "") out.style = String(v);
    }
    if (obj.weight !== undefined) {
      const v = evalVal(obj.weight, env);
      if (v !== null && v !== "") out.weight = v as MarginValue | "thin" | "thick";
    }
    if (obj.color !== undefined) {
      const v = evalVal(obj.color, env);
      if (v !== null && v !== "") out.color = String(v);
    }
    return out;
  }
  return raw;
}

function evalOptBorder(
  raw: BorderConfig | undefined,
  env: ExprEnv,
  fallback: ResolvedBorder,
  theme: ThemeConfig,
  fieldPath: string,
): ResolvedBorder | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw === "string") {
    const v = evalVal(raw, env);
    const resolved = v === null || v === "" ? "none" : String(v);
    return resolveBorderConfig(resolved, fieldPath, fallback, theme);
  }
  if (!isPlainRecord(raw)) {
    throw new Error(`${fieldPath} must be a border shorthand or object.`);
  }
  if ("style" in raw || "weight" in raw || "color" in raw) {
    return resolveBorderConfig(evalBorderEdgeRaw(raw as BorderEdgeObjectConfig, env), fieldPath, fallback, theme);
  }
  const sides: Record<string, BorderEdgeConfig> = {};
  for (const s of ["top", "right", "bottom", "left"] as const) {
    if (raw[s] !== undefined) {
      sides[s] = evalBorderEdgeRaw(raw[s] as BorderEdgeConfig, env);
    }
  }
  return resolveBorderConfig(sides as BorderConfig, fieldPath, fallback, theme);
}

function evalTrack(
  raw: number | string | undefined,
  env: ExprEnv,
  fieldPath: string,
  defaultVal: TrackSpec = { value: 1, unit: "fr" },
): TrackSpec {
  if (raw === undefined) return defaultVal;
  const v = evalVal(raw, env);
  if (v === null || v === "") return defaultVal;
  return parseTrack(v as number | string, fieldPath, defaultVal);
}

function evalDim(raw: number | string | undefined, env: ExprEnv, fieldPath: string): DimSpec {
  if (raw === undefined) return { value: 100, unit: "pct" };
  const v = evalVal(raw, env);
  if (v === null || v === "") return { value: 100, unit: "pct" };
  if (typeof v === "number") return { value: v, unit: "mm" };
  return parseDim(String(v), fieldPath);
}

function evalLengthMm(raw: MarginValue, env: ExprEnv, fieldPath: string): number {
  const v = evalVal(raw, env);
  return parseLengthMm(v as MarginValue, fieldPath);
}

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
    pattern_fit: config.grid.pattern_fit,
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
    pattern_fit: PatternFit;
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
    pattern_fit: patch.pattern_fit ?? base.pattern_fit,
    spacing_mm: patch.spacing_mm ?? base.spacing_mm,
  };
}

function emptyCell(overrides: Partial<ResolvedCell> = {}): ResolvedCell {
  return {
    col_span: overrides.col_span ?? 1,
    row_span: overrides.row_span ?? 1,
    bg_color: overrides.bg_color ?? null,
    pattern: overrides.pattern ?? null,
    pattern_fit: overrides.pattern_fit ?? "tile",
    spacing_mm: overrides.spacing_mm ?? 3.55,
    border: overrides.border ?? { ...NO_BORDER },
    children: overrides.children ?? [],
  };
}

function isZeroMargin(m: ResolvedMargin): boolean {
  return m.top === 0 && m.right === 0 && m.bottom === 0 && m.left === 0;
}

// ---- Component Resolution ----

interface ResolvedComponentInvocation {
  compDef: ComponentDefConfig;
  compEnv: ExprEnv;
  nextDepth: number;
}

function resolveComponentCall(
  compName: string,
  withRaw: Record<string, unknown> | undefined,
  callerEnv: ExprEnv,
  rt: RuntimeContext,
  compDepth: number,
): ResolvedComponentInvocation {
  if (compDepth >= MAX_COMP_DEPTH) {
    throw new Error(`Maximum component recursion depth (${MAX_COMP_DEPTH}) exceeded while invoking "${compName}".`);
  }
  const compDef = rt.config.components[compName];
  if (!compDef) {
    throw new Error(`Unknown component "${compName}".`);
  }

  const evaluatedWith: Record<string, ExprValue> = {};
  if (withRaw) {
    for (const [k, v] of Object.entries(withRaw)) {
      evaluatedWith[k] = evalVal(v, callerEnv);
    }
  }

  const resolvedParams: Record<string, ExprValue> = {};
  for (const [paramName, defaultVal] of Object.entries(compDef.params ?? {})) {
    if (Object.prototype.hasOwnProperty.call(evaluatedWith, paramName)) {
      resolvedParams[paramName] = evaluatedWith[paramName]!;
    } else if (defaultVal === "required") {
      throw new Error(`Component "${compName}" requires parameter "${paramName}".`);
    } else {
      resolvedParams[paramName] = toExprValue(defaultVal);
    }
  }
  for (const [k, v] of Object.entries(evaluatedWith)) {
    if (!Object.prototype.hasOwnProperty.call(resolvedParams, k)) {
      resolvedParams[k] = v;
    }
  }

  // Isolated component scope: only base globals (vars, calendar, theme) + params (+ bare param aliases)
  let compEnv: ExprEnv = {
    vars: {
      ...resolvedParams,
      vars: rt.baseVars.vars,
      calendar: rt.baseVars.calendar,
      theme: rt.baseVars.theme,
      params: resolvedParams,
    },
    fns: callerEnv.fns,
  };
  compEnv = evalLet(compDef.let, compEnv);

  return { compDef, compEnv, nextDepth: compDepth + 1 };
}

// ---- Items: Shape & Text ----

function buildShapeItem(
  raw: ShapeItemConfig,
  inherited: StyleCtx,
  env: ExprEnv,
  rt: RuntimeContext,
  side: "left" | "right" = "right",
): ResolvedShapeItem {
  const th = rt.config.theme;
  const kind = evalString(raw.kind, env) as ShapeKind;
  if (kind !== "square" && kind !== "circle") {
    throw new Error(`shape.kind ("${kind}") must be "square" or "circle".`);
  }
  const sizeMm = raw.size !== undefined ? evalLengthMm(raw.size, env, "shape.size") : 2.5;
  const widthMm = raw.width !== undefined ? evalLengthMm(raw.width, env, "shape.width") : sizeMm;
  const heightMm = raw.height !== undefined ? evalLengthMm(raw.height, env, "shape.height") : sizeMm;

  const fillEval = raw.fill !== undefined ? evalVal(raw.fill, env) : undefined;
  const fillColor =
    fillEval === undefined || fillEval === null || fillEval === "" || fillEval === "none"
      ? null
      : (resolveColor(String(fillEval), th, "shape.fill") ?? null);

  const strokeEval = raw.stroke !== undefined ? evalVal(raw.stroke, env) : undefined;
  const strokeColor =
    strokeEval === "none" || strokeEval === null
      ? null
      : strokeEval !== undefined && strokeEval !== ""
        ? (resolveColor(String(strokeEval), th, "shape.stroke") ?? th.rule_line)
        : fillColor === null
          ? th.rule_line
          : null;

  const strokeWidthMm =
    raw.stroke_width !== undefined
      ? evalLengthMm(raw.stroke_width, env, "shape.stroke_width")
      : (0.5 * 25.4) / 72;
  const radiusMm = raw.radius !== undefined ? evalLengthMm(raw.radius, env, "shape.radius") : 0;

  return {
    kind: "shape",
    shape: kind,
    width_mm: widthMm,
    height_mm: heightMm,
    fill_color: fillColor,
    stroke_color: strokeColor,
    stroke_width_mm: strokeWidthMm,
    radius_mm: radiusMm,
    x_align: evalOptAlign(raw.x_align, env, "shape.x_align") ?? inherited.x_align,
    y_align: evalOptAlign(raw.y_align, env, "shape.y_align") ?? inherited.y_align,
    margin: evalOptMargin(raw.margin, env, side, "shape.margin") ?? inherited.margin,
  };
}

function buildTextItems(
  raw: TextItemConfig,
  inherited: StyleCtx,
  env: ExprEnv,
  rt: RuntimeContext,
  side: "left" | "right" = "right",
): ResolvedTextItem[] {
  const th = rt.config.theme;
  const text = evalString(raw.text, env);

  const badgeVal = raw.badge !== undefined ? Boolean(evalVal(raw.badge, env)) : false;
  let badgeColors: string[] = [];
  if (raw.badge_colors !== undefined && raw.badge_colors !== null) {
    const evaluated = evalVal(raw.badge_colors, env);
    if (Array.isArray(evaluated)) {
      badgeColors = evaluated
        .filter((c): c is string => typeof c === "string" && c.trim() !== "")
        .map((c) => resolveColor(c, th, "text.badge_colors") ?? c);
    }
  }

  const dotColor = evalOptBgColor(raw.dot_color, env, th, "text.dot_color") ?? null;

  // Skip empty text items when there are no badge colors or leading dot to draw
  if (text === "" && badgeColors.length === 0 && dotColor === null) {
    return [];
  }

  const f = expandTextStyle(
    evalOptTextStyle(raw.text_style, env),
    evalOptFontWeight(raw.font_weight, env, "text.font_weight"),
    evalOptFontStyle(raw.font_style, env, "text.font_style"),
  );

  const linkRaw = raw.link_to !== undefined ? evalString(raw.link_to, env).trim() : "";
  const linkAnchor = linkRaw !== "" ? linkRaw : null;

  const opacity = evalOptNumber(raw.opacity, env, "text.opacity") ?? 1;
  if (opacity < 0 || opacity > 1) {
    throw new Error(`text.opacity must be in [0, 1], got ${opacity}.`);
  }

  return [
    {
      kind: "text",
      text,
      x_align: evalOptAlign(raw.x_align, env, "text.x_align") ?? inherited.x_align,
      y_align: evalOptAlign(raw.y_align, env, "text.y_align") ?? inherited.y_align,
      margin: evalOptMargin(raw.margin, env, side, "text.margin") ?? inherited.margin,
      text_color: evalOptTextColor(raw.text_color, env, th, "text.text_color") ?? inherited.text_color,
      font_weight: f.font_weight ?? inherited.font_weight,
      font_style: f.font_style ?? inherited.font_style,
      font_size: evalOptNumber(raw.font_size, env, "text.font_size") ?? inherited.font_size,
      rotate: evalOptNumber(raw.rotate, env, "text.rotate") ?? inherited.rotate,
      bg_color: evalOptBgColor(raw.bg_color, env, th, "text.bg_color") ?? null,
      dot_color: dotColor,
      badge_slot: badgeVal,
      badge_colors: badgeColors,
      link_anchor: linkAnchor,
      opacity,
    },
  ];
}

// ---- Recursive Cell & Component-Child Builder ----

function buildUseChild(
  u: ComponentUseChildConfig,
  inherited: StyleCtx,
  callerEnv: ExprEnv,
  rt: RuntimeContext,
  side: "left" | "right",
  compDepth: number,
): ResolvedTable {
  const th = rt.config.theme;
  const childEnv = evalLet(u.let, callerEnv);
  const { compDef, compEnv, nextDepth } = resolveComponentCall(u.use, u.with, childEnv, rt, compDepth);
  const cell = buildCellFromConfig(compDef, inherited, NO_BORDER, compEnv, rt, side, nextDepth);

  let tbl: ResolvedTable;
  if (cell.children.length === 1 && cell.children[0]!.kind === "table") {
    tbl = cell.children[0]!;
  } else {
    tbl = {
      kind: "table",
      width: { value: 100, unit: "pct" },
      height: { value: 100, unit: "pct" },
      x_align: 0.5,
      y_align: 0.5,
      margin: { ...ZERO_MARGIN },
      bg_color: null,
      col_tracks: [{ value: 1, unit: "fr" }],
      row_tracks: [{ value: 1, unit: "fr" }],
      cells: [[cell]],
    };
  }

  if (u.width !== undefined) tbl.width = evalDim(u.width, childEnv, "use.width");
  if (u.height !== undefined) tbl.height = evalDim(u.height, childEnv, "use.height");
  const xa = evalOptAlign(u.x_align, childEnv, "use.x_align");
  if (xa !== undefined) tbl.x_align = xa;
  const ya = evalOptAlign(u.y_align, childEnv, "use.y_align");
  if (ya !== undefined) tbl.y_align = ya;
  const margin = evalOptMargin(u.margin, childEnv, side, "use.margin");
  if (margin !== undefined) tbl.margin = margin;
  if (u.bg_color !== undefined) {
    tbl.bg_color = evalOptBgColor(u.bg_color, childEnv, th, "use.bg_color") ?? null;
  }
  if (u.border !== undefined) {
    const b = evalOptBorder(u.border, childEnv, NO_BORDER, th, "use.border")!;
    if (tbl.cells.length === 1 && tbl.cells[0]!.length === 1) {
      tbl.cells[0]![0]!.border = b;
    }
  }
  return tbl;
}

function buildCellFromConfig(
  cfg: CellConfig,
  inherited: StyleCtx,
  defaultBorder: ResolvedBorder,
  env: ExprEnv,
  rt: RuntimeContext,
  side: "left" | "right" = "right",
  compDepth = 0,
): ResolvedCell {
  const th = rt.config.theme;
  const cellEnv = evalLet(cfg.let, env);

  // Component invocation on a Cell (e.g. row `- use: std.page_header` or table `cell: { use: std.mini_cal }`)
  if (cfg.use !== undefined) {
    const { compDef, compEnv, nextDepth } = resolveComponentCall(cfg.use, cfg.with, cellEnv, rt, compDepth);
    const cell = buildCellFromConfig(compDef, inherited, defaultBorder, compEnv, rt, side, nextDepth);

    if (cfg.border !== undefined) {
      cell.border = evalOptBorder(cfg.border, cellEnv, cell.border, th, "use.border")!;
    }
    if (cfg.bg_color !== undefined) {
      cell.bg_color = evalOptBgColor(cfg.bg_color, cellEnv, th, "use.bg_color") ?? null;
    }
    if (cfg.pattern !== undefined) {
      cell.pattern = evalOptPattern(cfg.pattern, cellEnv, "use.pattern") ?? null;
    }
    if (cfg.pattern_fit !== undefined) {
      cell.pattern_fit = evalOptPatternFit(cfg.pattern_fit, cellEnv, "use.pattern_fit") ?? cell.pattern_fit;
    }
    if (cfg.margin !== undefined) {
      const m = evalOptMargin(cfg.margin, cellEnv, side, "use.margin")!;
      if (cell.children.length === 1 && cell.children[0]!.kind === "table" && isZeroMargin(cell.children[0]!.margin)) {
        cell.children[0]!.margin = m;
      } else {
        for (const ch of cell.children) {
          if (isZeroMargin(ch.margin)) {
            ch.margin = m;
          }
        }
      }
    }
    return cell;
  }

  const cf = expandTextStyle(
    evalOptTextStyle(cfg.text_style, cellEnv),
    evalOptFontWeight(cfg.font_weight, cellEnv, "cell.font_weight"),
    evalOptFontStyle(cfg.font_style, cellEnv, "cell.font_style"),
  );
  const resolvedMargin = evalOptMargin(cfg.margin, cellEnv, side, "cell.margin");
  const style = mergeStyle(inherited, {
    x_align: evalOptAlign(cfg.x_align, cellEnv, "cell.x_align"),
    y_align: evalOptAlign(cfg.y_align, cellEnv, "cell.y_align"),
    margin: resolvedMargin,
    text_color: evalOptTextColor(cfg.text_color, cellEnv, th, "cell.text_color"),
    font_weight: cf.font_weight,
    font_style: cf.font_style,
    font_size: evalOptNumber(cfg.font_size, cellEnv, "cell.font_size"),
    rotate: evalOptNumber(cfg.rotate, cellEnv, "cell.rotate"),
    bg_color: evalOptBgColor(cfg.bg_color, cellEnv, th, "cell.bg_color"),
    pattern: evalOptPattern(cfg.pattern, cellEnv, "cell.pattern"),
    pattern_fit: evalOptPatternFit(cfg.pattern_fit, cellEnv, "cell.pattern_fit"),
    spacing_mm: evalOptNumber(cfg.spacing_mm, cellEnv, "cell.spacing_mm"),
  });

  const border =
    cfg.border !== undefined
      ? evalOptBorder(cfg.border, cellEnv, defaultBorder, th, "cell.border")!
      : { ...defaultBorder };

  const children: Array<ResolvedTextItem | ResolvedShapeItem | ResolvedTable> = [];

  if (cfg.text !== undefined) {
    children.push(...buildTextItems({ text: cfg.text, link_to: cfg.link_to }, style, cellEnv, rt, side));
  }
  if (cfg.texts) {
    for (const t of cfg.texts) {
      children.push(...buildTextItems(t, style, cellEnv, rt, side));
    }
  }
  if (cfg.shape) {
    children.push(buildShapeItem(cfg.shape, style, cellEnv, rt, side));
  }
  if (cfg.shapes) {
    for (const s of cfg.shapes) {
      children.push(buildShapeItem(s, style, cellEnv, rt, side));
    }
  }
  if (cfg.table) {
    const tblCfg: TableConfig =
      cfg.margin !== undefined && cfg.table.margin === undefined
        ? { ...cfg.table, margin: cfg.margin }
        : cfg.table;
    children.push(buildTable(tblCfg, style, cellEnv, rt, side, compDepth));
  }
  if (cfg.rows !== undefined || cfg.columns !== undefined || cfg.cell !== undefined) {
    children.push(
      buildTable(
        {
          rows: cfg.rows,
          columns: cfg.columns,
          cell: cfg.cell,
          margin: cfg.margin,
        },
        style,
        cellEnv,
        rt,
        side,
        compDepth,
      ),
    );
  }
  if (cfg.children) {
    for (const ch of cfg.children as CellChildConfig[]) {
      if ("use" in ch && ch.use !== undefined) {
        children.push(buildUseChild(ch, style, cellEnv, rt, side, compDepth));
      } else if ("table" in ch && ch.table !== undefined) {
        children.push(buildTable(ch.table, style, cellEnv, rt, side, compDepth));
      } else if ("shape" in ch && ch.shape !== undefined) {
        children.push(buildShapeItem(ch.shape, style, cellEnv, rt, side));
      } else {
        children.push(...buildTextItems(ch as TextItemConfig, style, cellEnv, rt, side));
      }
    }
  }

  return {
    col_span: 1,
    row_span: 1,
    bg_color: style.bg_color,
    pattern: style.pattern,
    pattern_fit: style.pattern_fit,
    spacing_mm: style.spacing_mm,
    border,
    children,
  };
}

// ---- Recursive Column Tree & Row Expansion ----

interface NormColNode {
  key: string;
  cfg: TableColumnObjectConfig;
  children: NormColNode[];
}

interface LeafCol {
  key: string;
  width: TrackSpec;
  cfgChain: TableColumnObjectConfig[]; // ancestor -> leaf configs for per-row style/border evaluation
  inheritLeftRaw: BorderEdgeConfig | undefined;
  inheritRightRaw: BorderEdgeConfig | undefined;
  content: CellConfig;
  rowOverrides: Record<string, CellConfig>;
}

interface GroupColSpan {
  key: string;
  startIndex: number;
  span: number;
  cfgChain: TableColumnObjectConfig[];
  inheritLeftRaw: BorderEdgeConfig | undefined;
  inheritRightRaw: BorderEdgeConfig | undefined;
  rowOverrides: Record<string, CellConfig>;
}

function normalizeColumnTree(raw: TableColumnsConfig, env: ExprEnv): NormColNode[] {
  if (typeof raw === "number" || typeof raw === "string") {
    const count = evalNonNegInt(raw, env, "table.columns");
    return Array.from({ length: count }, (_, i) => ({
      key: String(i + 1),
      cfg: {},
      children: [],
    }));
  }
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) => {
      if (typeof entry === "string") {
        const key = evalString(entry, env) || String(idx + 1);
        return { key, cfg: {}, children: [] };
      }
      const key = entry.id ?? (entry.name ? evalString(entry.name, env) : String(idx + 1));
      return {
        key,
        cfg: entry,
        children: entry.columns ? normalizeColumnTree(entry.columns, env) : [],
      };
    });
  }
  return Object.entries(raw).map(([key, val]) => {
    const cfg: TableColumnObjectConfig = val ?? {};
    return {
      key,
      cfg,
      children: cfg.columns ? normalizeColumnTree(cfg.columns, env) : [],
    };
  });
}

function extractEdgeRaw(border: BorderConfig | undefined, side: "left" | "right"): BorderEdgeConfig | undefined {
  if (border === undefined) return undefined;
  if (typeof border === "string") return border;
  if (isPlainRecord(border)) {
    if ("style" in border || "weight" in border || "color" in border) {
      return border as BorderEdgeObjectConfig;
    }
    return border[side] as BorderEdgeConfig | undefined;
  }
  return undefined;
}

function flattenColumns(
  nodes: NormColNode[],
  env: ExprEnv,
): { leaves: LeafCol[]; groups: GroupColSpan[] } {
  const groups: GroupColSpan[] = [];
  const leaves: LeafCol[] = [];

  const walk = (
    node: NormColNode,
    ancestors: TableColumnObjectConfig[],
    inheritLeftRaw: BorderEdgeConfig | undefined,
    inheritRightRaw: BorderEdgeConfig | undefined,
  ): number => {
    const chain = [...ancestors, node.cfg];
    const ownLeft = extractEdgeRaw(node.cfg.border, "left");
    const ownRight = extractEdgeRaw(node.cfg.border, "right");

    if (node.children.length === 0) {
      const colContent: CellConfig = {};
      if (node.cfg.text !== undefined) colContent.text = node.cfg.text;
      if (node.cfg.texts !== undefined) colContent.texts = node.cfg.texts;
      if (node.cfg.shape !== undefined) colContent.shape = node.cfg.shape;
      if (node.cfg.shapes !== undefined) colContent.shapes = node.cfg.shapes;
      if (node.cfg.table !== undefined) colContent.table = node.cfg.table;
      if (node.cfg.children !== undefined) colContent.children = node.cfg.children;

      leaves.push({
        key: node.key,
        width: evalTrack(node.cfg.width, env, `column["${node.key}"].width`),
        cfgChain: chain,
        inheritLeftRaw,
        inheritRightRaw,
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
      const childLeft = isFirst ? (ownLeft ?? inheritLeftRaw) : undefined;
      const childRight = isLast ? (ownRight ?? inheritRightRaw) : undefined;
      span += walk(child, chain, childLeft, childRight);
    });

    groups.push({
      key: node.key,
      startIndex: startIdx,
      span,
      cfgChain: chain,
      inheritLeftRaw,
      inheritRightRaw,
      rowOverrides: node.cfg.rows ?? {},
    });
    return span;
  };

  for (const n of nodes) {
    walk(n, [], undefined, undefined);
  }
  return { leaves, groups };
}

function resolveColChainStyle(
  tableStyle: StyleCtx,
  chain: TableColumnObjectConfig[],
  env: ExprEnv,
  th: ThemeConfig,
  side: "left" | "right",
): StyleCtx {
  let cur = tableStyle;
  for (const cfg of chain) {
    const f = expandTextStyle(
      evalOptTextStyle(cfg.text_style, env),
      evalOptFontWeight(cfg.font_weight, env, "column.font_weight"),
      evalOptFontStyle(cfg.font_style, env, "column.font_style"),
    );
    cur = mergeStyle(cur, {
      x_align: evalOptAlign(cfg.x_align, env, "column.x_align"),
      y_align: evalOptAlign(cfg.y_align, env, "column.y_align"),
      margin: evalOptMargin(cfg.margin, env, side, "column.margin"),
      text_color: evalOptTextColor(cfg.text_color, env, th, "column.text_color"),
      font_weight: f.font_weight,
      font_style: f.font_style,
      font_size: evalOptNumber(cfg.font_size, env, "column.font_size"),
      rotate: evalOptNumber(cfg.rotate, env, "column.rotate"),
      bg_color: evalOptBgColor(cfg.bg_color, env, th, "column.bg_color"),
      pattern: evalOptPattern(cfg.pattern, env, "column.pattern"),
      pattern_fit: evalOptPatternFit(cfg.pattern_fit, env, "column.pattern_fit"),
      spacing_mm: evalOptNumber(cfg.spacing_mm, env, "column.spacing_mm"),
    });
  }
  return cur;
}

function resolveColBorder(
  ownBorderRaw: BorderConfig | undefined,
  inheritLeftRaw: BorderEdgeConfig | undefined,
  inheritRightRaw: BorderEdgeConfig | undefined,
  defaultColBorder: ResolvedBorder,
  env: ExprEnv,
  th: ThemeConfig,
): ResolvedBorder {
  const ownBorder =
    ownBorderRaw !== undefined ? evalOptBorder(ownBorderRaw, env, defaultColBorder, th, "column.border") : undefined;
  const inheritLeft =
    inheritLeftRaw !== undefined
      ? evalOptBorder({ left: inheritLeftRaw }, env, defaultColBorder, th, "column.border")!.left
      : undefined;
  const inheritRight =
    inheritRightRaw !== undefined
      ? evalOptBorder({ right: inheritRightRaw }, env, defaultColBorder, th, "column.border")!.right
      : undefined;

  const hasOwnLeft = extractEdgeRaw(ownBorderRaw, "left") !== undefined;
  const hasOwnRight = extractEdgeRaw(ownBorderRaw, "right") !== undefined;

  return {
    top: ownBorder ? ownBorder.top : defaultColBorder.top,
    bottom: ownBorder ? ownBorder.bottom : defaultColBorder.bottom,
    left: hasOwnLeft && ownBorder ? ownBorder.left : (inheritLeft ?? defaultColBorder.left),
    right: hasOwnRight && ownBorder ? ownBorder.right : (inheritRight ?? defaultColBorder.right),
  };
}

interface NormRow {
  key: string;
  height: TrackSpec;
  cfg: TableRowObjectConfig;
  rowEnv: ExprEnv;
}

function resolveRowHeight(
  entry: TableRowObjectConfig,
  rowEnv: ExprEnv,
  rt: RuntimeContext,
  compDepth: number,
  fieldPath: string,
): TrackSpec {
  if (entry.height !== undefined) {
    return evalTrack(entry.height, rowEnv, fieldPath);
  }
  if (entry.use !== undefined) {
    const { compDef, compEnv } = resolveComponentCall(entry.use, entry.with, rowEnv, rt, compDepth);
    if (compDef.height !== undefined) {
      return evalTrack(compDef.height, compEnv, `${fieldPath}(${entry.use}.height)`);
    }
  }
  return { value: 1, unit: "fr" };
}

function expandRowEntry(
  entry: string | TableRowObjectConfig,
  fallbackKey: string,
  env: ExprEnv,
  rt: RuntimeContext,
  compDepth: number,
  fieldPath: string,
): NormRow[] {
  if (typeof entry === "string") {
    const key = evalString(entry, env) || fallbackKey;
    return [{ key, height: { value: 1, unit: "fr" }, cfg: { text: key }, rowEnv: env }];
  }
  if (entry.repeat !== undefined) {
    const count = evalNonNegInt(entry.repeat, env, `${fieldPath}.repeat`);
    const out: NormRow[] = [];
    for (let i = 0; i < count; i++) {
      const iterEnv = evalLet(entry.let, withVars(env, { i }));
      const key =
        entry.id ?? (entry.name ? evalString(entry.name, iterEnv) : String(i + 1));
      const { repeat: _r, let: _l, ...restCfg } = entry;
      out.push({
        key,
        height: resolveRowHeight(restCfg, iterEnv, rt, compDepth, `${fieldPath}[${i}].height`),
        cfg: restCfg,
        rowEnv: iterEnv,
      });
    }
    return out;
  }
  const rowEnv = evalLet(entry.let, env);
  const key = entry.id ?? (entry.name ? evalString(entry.name, rowEnv) : fallbackKey);
  const { let: _l, ...restCfg } = entry;
  return [
    {
      key,
      height: resolveRowHeight(restCfg, rowEnv, rt, compDepth, `${fieldPath}.height`),
      cfg: restCfg,
      rowEnv,
    },
  ];
}

function normalizeRows(
  raw: TableRowsConfig | undefined,
  env: ExprEnv,
  rt: RuntimeContext,
  compDepth: number,
): NormRow[] {
  if (raw === undefined) {
    return [{ key: "1", height: { value: 1, unit: "fr" }, cfg: {}, rowEnv: env }];
  }
  if (typeof raw === "number" || typeof raw === "string") {
    const count = evalNonNegInt(raw, env, "table.rows");
    return Array.from({ length: count }, (_, i) => ({
      key: String(i + 1),
      height: { value: 1, unit: "fr" },
      cfg: {},
      rowEnv: env,
    }));
  }
  if (Array.isArray(raw)) {
    const out: NormRow[] = [];
    raw.forEach((entry, idx) => {
      out.push(...expandRowEntry(entry, String(idx + 1), env, rt, compDepth, `rows[${idx}]`));
    });
    return out;
  }
  const out: NormRow[] = [];
  for (const [key, val] of Object.entries(raw)) {
    const cfg: TableRowObjectConfig = val ?? {};
    out.push(...expandRowEntry(cfg, key, env, rt, compDepth, `rows["${key}"]`));
  }
  return out;
}

// ---- General Parameterized Table Builder ----

function buildTable(
  tbl: TableConfig,
  inherited: StyleCtx,
  env: ExprEnv,
  rt: RuntimeContext,
  side: "left" | "right" = "right",
  compDepth = 0,
): ResolvedTable {
  const th = rt.config.theme;
  const tf = expandTextStyle(
    evalOptTextStyle(tbl.text_style, env),
    evalOptFontWeight(tbl.font_weight, env, "table.font_weight"),
    evalOptFontStyle(tbl.font_style, env, "table.font_style"),
  );

  // Table's own margin positions the table inside its parent cell; never leak parent margin into inner cells.
  const tableStyle = mergeStyle(inherited, {
    x_align: evalOptAlign(tbl.x_align, env, "table.x_align"),
    y_align: evalOptAlign(tbl.y_align, env, "table.y_align"),
    margin: { ...ZERO_MARGIN },
    text_color: evalOptTextColor(tbl.text_color, env, th, "table.text_color"),
    font_weight: tf.font_weight,
    font_style: tf.font_style,
    font_size: evalOptNumber(tbl.font_size, env, "table.font_size"),
    rotate: evalOptNumber(tbl.rotate, env, "table.rotate"),
    bg_color: tbl.bg_color !== undefined ? (evalOptBgColor(tbl.bg_color, env, th, "table.bg_color") ?? null) : null,
    pattern: tbl.pattern !== undefined ? (evalOptPattern(tbl.pattern, env, "table.pattern") ?? null) : null,
    pattern_fit: evalOptPatternFit(tbl.pattern_fit, env, "table.pattern_fit"),
    spacing_mm: evalOptNumber(tbl.spacing_mm, env, "table.spacing_mm"),
  });

  const tableWidth = evalDim(tbl.width, env, "table.width");
  const tableHeight = evalDim(tbl.height, env, "table.height");
  const tableXAlign = evalOptAlign(tbl.x_align, env, "table.x_align") ?? 0.5;
  const tableYAlign = evalOptAlign(tbl.y_align, env, "table.y_align") ?? 0.5;
  const tableMargin = evalOptMargin(tbl.margin, env, side, "table.margin") ?? { ...ZERO_MARGIN };
  const tableBg = tbl.bg_color !== undefined ? (evalOptBgColor(tbl.bg_color, env, th, "table.bg_color") ?? null) : null;

  // Mode 1: Parameterized Matrix Table (`cell:` template evaluated with { r, c })
  if (tbl.cell !== undefined) {
    const rowCount = evalNonNegInt(tbl.rows ?? 1, env, "table.rows");
    const colCount = evalNonNegInt(tbl.columns ?? 1, env, "table.columns");
    const defaultCellBorder =
      tbl.border !== undefined ? evalOptBorder(tbl.border, env, NO_BORDER, th, "table.border")! : NO_BORDER;

    const colTracks: TrackSpec[] = Array.from({ length: colCount }, () => ({ value: 1, unit: "fr" as const }));
    const rowTracks: TrackSpec[] = Array.from({ length: rowCount }, () => ({ value: 1, unit: "fr" as const }));
    const gridCells: ResolvedCell[][] = [];

    for (let r = 0; r < rowCount; r++) {
      const rowCells: ResolvedCell[] = [];
      for (let c = 0; c < colCount; c++) {
        const cellEnv = withVars(env, { r, c });
        rowCells.push(buildCellFromConfig(tbl.cell, tableStyle, defaultCellBorder, cellEnv, rt, side, compDepth));
      }
      gridCells.push(rowCells);
    }

    return {
      kind: "table",
      width: tableWidth,
      height: tableHeight,
      x_align: tableXAlign,
      y_align: tableYAlign,
      margin: tableMargin,
      bg_color: tableBg,
      col_tracks: colTracks,
      row_tracks: rowTracks,
      cells: gridCells,
    };
  }

  // Mode 2: General Row/Column Table (including layout-only row stacks, repeat rows, and Ergogen column trees)
  const isLayoutOnly = tbl.columns === undefined;
  const colNodes = normalizeColumnTree(tbl.columns ?? 1, env);
  const defaultCellBorder: ResolvedBorder =
    tbl.border !== undefined
      ? evalOptBorder(tbl.border, env, NO_BORDER, th, "table.border")!
      : isLayoutOnly
        ? { ...NO_BORDER }
        : {
            top: { ...NO_BORDER_EDGE },
            right: { ...NO_BORDER_EDGE },
            bottom: { ...THIN_BORDER_EDGE },
            left: { ...THIN_BORDER_EDGE },
          };

  const { leaves, groups } = flattenColumns(colNodes, env);
  const normRows = normalizeRows(tbl.rows, env, rt, compDepth);

  const colTracks: TrackSpec[] = leaves.map((l) => l.width);
  const rowTracks: TrackSpec[] = [];
  const gridCells: ResolvedCell[][] = [];

  for (const nr of normRows) {
    rowTracks.push(nr.height);
    const rowCells: ResolvedCell[] = [];
    const rEnv = nr.rowEnv;
    const rowBorder =
      nr.cfg.border !== undefined
        ? evalOptBorder(nr.cfg.border, rEnv, defaultCellBorder, th, "row.border")!
        : defaultCellBorder;
    const explicitRowBg =
      nr.cfg.bg_color !== undefined ? (evalOptBgColor(nr.cfg.bg_color, rEnv, th, "row.bg_color") ?? null) : null;
    const rf = expandTextStyle(
      evalOptTextStyle(nr.cfg.text_style, rEnv),
      evalOptFontWeight(nr.cfg.font_weight, rEnv, "row.font_weight"),
      evalOptFontStyle(nr.cfg.font_style, rEnv, "row.font_style"),
    );

    let c = 0;
    while (c < leaves.length) {
      // Check if an ancestor column group starting at `c` defines an override for this row (e.g. group_header)
      const matchingGroup = groups.find(
        (g) => g.startIndex === c && g.rowOverrides[nr.key] !== undefined,
      );
      if (matchingGroup) {
        const gOverride = matchingGroup.rowOverrides[nr.key]!;
        const gStyle = resolveColChainStyle(tableStyle, matchingGroup.cfgChain, rEnv, th, side);
        const gBorder = resolveColBorder(
          matchingGroup.cfgChain[matchingGroup.cfgChain.length - 1]!.border,
          matchingGroup.inheritLeftRaw,
          matchingGroup.inheritRightRaw,
          NO_BORDER,
          rEnv,
          th,
        );
        const mergedBg = explicitRowBg ?? gStyle.bg_color;
        const mergedStyle = mergeStyle(gStyle, {
          x_align: evalOptAlign(nr.cfg.x_align, rEnv, "row.x_align"),
          y_align: evalOptAlign(nr.cfg.y_align, rEnv, "row.y_align"),
          margin: evalOptMargin(nr.cfg.margin, rEnv, side, "row.margin"),
          text_color: evalOptTextColor(nr.cfg.text_color, rEnv, th, "row.text_color"),
          font_weight: rf.font_weight,
          font_style: rf.font_style,
          font_size: evalOptNumber(nr.cfg.font_size, rEnv, "row.font_size"),
          rotate: evalOptNumber(nr.cfg.rotate, rEnv, "row.rotate"),
          bg_color: mergedBg,
          pattern: evalOptPattern(nr.cfg.pattern, rEnv, "row.pattern"),
          pattern_fit: evalOptPatternFit(nr.cfg.pattern_fit, rEnv, "row.pattern_fit"),
          spacing_mm: evalOptNumber(nr.cfg.spacing_mm, rEnv, "row.spacing_mm"),
        });
        const mergedBorder: ResolvedBorder = {
          top: nr.cfg.border !== undefined ? rowBorder.top : gBorder.top,
          bottom: nr.cfg.border !== undefined ? rowBorder.bottom : gBorder.bottom,
          left: gBorder.left,
          right: gBorder.right,
        };
        const cell = buildCellFromConfig(gOverride, mergedStyle, mergedBorder, rEnv, rt, side, compDepth);
        cell.col_span = matchingGroup.span;
        rowCells.push(cell);
        c += matchingGroup.span;
        continue;
      }

      const leaf = leaves[c]!;

      // Single-column layout row: render the row's own CellConfig directly
      if (isLayoutOnly && leaves.length === 1) {
        const cell = buildCellFromConfig(nr.cfg, tableStyle, rowBorder, rEnv, rt, side, compDepth);
        if (cell.bg_color === null && explicitRowBg !== null) cell.bg_color = explicitRowBg;
        rowCells.push(cell);
        c++;
        continue;
      }

      // Multi-column cell: Table -> Column -> Row -> col.rows[rowKey] -> row.cells[colKey]
      const colOverride = leaf.rowOverrides[nr.key];
      const rowOverride = nr.cfg.cells?.[leaf.key];
      const leafStyle = resolveColChainStyle(tableStyle, leaf.cfgChain, rEnv, th, side);
      const leafBorder = resolveColBorder(
        leaf.cfgChain[leaf.cfgChain.length - 1]!.border,
        leaf.inheritLeftRaw,
        leaf.inheritRightRaw,
        defaultCellBorder,
        rEnv,
        th,
      );
      const mergedBg = explicitRowBg ?? leafStyle.bg_color;

      const mergedStyle = mergeStyle(leafStyle, {
        x_align: evalOptAlign(nr.cfg.x_align, rEnv, "row.x_align"),
        y_align: evalOptAlign(nr.cfg.y_align, rEnv, "row.y_align"),
        margin: evalOptMargin(nr.cfg.margin, rEnv, side, "row.margin"),
        text_color: evalOptTextColor(nr.cfg.text_color, rEnv, th, "row.text_color"),
        font_weight: rf.font_weight,
        font_style: rf.font_style,
        font_size: evalOptNumber(nr.cfg.font_size, rEnv, "row.font_size"),
        rotate: evalOptNumber(nr.cfg.rotate, rEnv, "row.rotate"),
        bg_color: mergedBg,
        pattern: evalOptPattern(nr.cfg.pattern, rEnv, "row.pattern"),
        pattern_fit: evalOptPatternFit(nr.cfg.pattern_fit, rEnv, "row.pattern_fit"),
        spacing_mm: evalOptNumber(nr.cfg.spacing_mm, rEnv, "row.spacing_mm"),
      });

      const mergedBorder: ResolvedBorder = {
        top: nr.cfg.border !== undefined ? rowBorder.top : leafBorder.top,
        bottom: nr.cfg.border !== undefined ? rowBorder.bottom : leafBorder.bottom,
        left: leafBorder.left,
        right: leafBorder.right,
      };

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

      const cell = buildCellFromConfig(combinedOverride, mergedStyle, mergedBorder, rEnv, rt, side, compDepth);
      rowCells.push(cell);
      c++;
    }

    gridCells.push(rowCells);
  }

  return {
    kind: "table",
    width: tableWidth,
    height: tableHeight,
    x_align: tableXAlign,
    y_align: tableYAlign,
    margin: tableMargin,
    bg_color: tableBg,
    col_tracks: colTracks,
    row_tracks: rowTracks,
    cells: gridCells,
  };
}

function buildRootPageCell(
  cfg: CellConfig,
  env: ExprEnv,
  rt: RuntimeContext,
  side: "left" | "right",
  compDepth = 0,
): ResolvedCell {
  const pm = rt.config.paper.margins_mm;
  const defaultPageMargin: ResolvedMargin = {
    top: pm.top,
    bottom: pm.bottom,
    left: side === "right" ? pm.inner : pm.outer,
    right: side === "right" ? pm.outer : pm.inner,
  };

  const pageMargin =
    cfg.margin !== undefined
      ? evalOptMargin(cfg.margin, env, side, "page.margin")!
      : defaultPageMargin;

  const innerCfg: CellConfig = { ...cfg, margin: undefined };
  const innerCell = buildCellFromConfig(innerCfg, defaultStyle(rt.config), NO_BORDER, env, rt, side, compDepth);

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
    bg_color: rt.config.theme.surface,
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

function buildEventMap(config: JournalConfig): Map<string, CalendarRuntimeEvent[]> {
  const map = new Map<string, CalendarRuntimeEvent[]>();
  for (const ev of config.calendar.events) {
    const list = map.get(ev.date) ?? [];
    const bg = ev.bg_color ?? ev.color ?? null;
    list.push({ label: ev.label, bg_color: bg, text_color: ev.text_color ?? null });
    map.set(ev.date, list);
  }
  return map;
}

// ---- Public Entrypoint ----

export function buildJournalPlan(config: JournalConfig): JournalPlan {
  const startIso = config.calendar.start_date;
  const endIso = config.calendar.end_date;
  const eventMap = buildEventMap(config);

  const calFns = createCalendarFunctions({
    week_start: config.calendar.week_start,
    start_date: startIso,
    end_date: endIso,
    weekend_days: config.calendar.weekend_days,
    month_short: config.calendar.month_short,
    day_short: config.calendar.day_short,
    events: eventMap,
    calendars: config.calendar.calendars,
  });

  const baseVars = {
    vars: toExprValue(config.vars),
    calendar: toExprValue({
      year: config.calendar.year,
      start_date: startIso,
      end_date: endIso,
      week_start: config.calendar.week_start,
      month_names: config.calendar.month_names,
      month_short: config.calendar.month_short,
      day_short: config.calendar.day_short,
      weekend_days: config.calendar.weekend_days,
    }),
    theme: toExprValue(config.theme),
  };

  const baseEnv: ExprEnv = {
    vars: {
      vars: baseVars.vars,
      calendar: baseVars.calendar,
      theme: baseVars.theme,
    },
    fns: calFns,
  };

  const rt: RuntimeContext = { config, baseVars };

  const units: PlannedUnit[] = [];
  const usedAnchors = new Set<string>();
  let generatedAnchorCounter = 0;

  const emitPageOrSpread = (
    spec: {
      name?: string;
      anchor?: string;
      count?: number;
      page?: CellConfig;
      left?: CellConfig;
      right?: CellConfig;
    },
    env: ExprEnv,
    bookmarkLevel: number,
    compDepth: number,
  ): void => {
    const count = spec.count ?? 1;
    for (let k = 1; k <= count; k++) {
      const explicitAnchor = spec.anchor !== undefined ? evalString(spec.anchor, env).trim() : "";
      const baseAnchor = explicitAnchor !== "" ? explicitAnchor : `page-${++generatedAnchorCounter}`;
      const anchor = makeUniqueAnchor(count > 1 ? `${baseAnchor}-${k}` : baseAnchor, usedAnchors);
      const bookmark = spec.name !== undefined ? evalString(spec.name, env) : "";

      if (spec.page !== undefined) {
        units.push({
          kind: "single",
          anchor,
          bookmark,
          bookmark_level: bookmarkLevel,
          page: buildRootPageCell(spec.page, env, rt, "right", compDepth),
        });
      } else {
        units.push({
          kind: "spread",
          anchor,
          bookmark,
          bookmark_level: bookmarkLevel,
          left: spec.left !== undefined ? buildRootPageCell(spec.left, env, rt, "left", compDepth) : emptyCell(),
          right: spec.right !== undefined ? buildRootPageCell(spec.right, env, rt, "right", compDepth) : emptyCell(),
        });
      }
    }
  };

  const expandPageEntry = (
    entry: PageEntryConfig,
    env: ExprEnv,
    bookmarkLevel: number,
    compDepth = 0,
  ): void => {
    if (entry.repeat !== undefined) {
      const count = evalNonNegInt(entry.repeat, env, "pages[].repeat");
      const { repeat: _r, let: letBlock, ...rest } = entry;
      for (let i = 0; i < count; i++) {
        const iterEnv = evalLet(letBlock, withVars(env, { i }));
        expandPageEntry(rest, iterEnv, bookmarkLevel, compDepth);
      }
      return;
    }

    const curEnv = evalLet(entry.let, env);

    if (entry.items !== undefined) {
      for (const sub of entry.items) {
        const subLevel = sub.repeat !== undefined ? bookmarkLevel + 1 : bookmarkLevel;
        expandPageEntry(sub, curEnv, subLevel, compDepth);
      }
      return;
    }

    if (entry.use !== undefined) {
      const { compDef, compEnv, nextDepth } = resolveComponentCall(entry.use, entry.with, curEnv, rt, compDepth);
      if (compDef.page === undefined && compDef.left === undefined && compDef.right === undefined) {
        throw new Error(`Component "${entry.use}" used in pages[] must define "page" or "left"/"right".`);
      }
      const resolvedName = entry.name !== undefined ? evalString(entry.name, curEnv) : undefined;
      const resolvedAnchor = entry.anchor !== undefined ? evalString(entry.anchor, curEnv) : undefined;
      emitPageOrSpread(
        {
          name: resolvedName !== undefined ? resolvedName : compDef.name,
          anchor: resolvedAnchor !== undefined ? resolvedAnchor : compDef.anchor,
          count: entry.count,
          page: compDef.page,
          left: compDef.left,
          right: compDef.right,
        },
        compEnv,
        bookmarkLevel,
        nextDepth,
      );
      return;
    }

    emitPageOrSpread(entry, curEnv, bookmarkLevel, compDepth);
  };

  for (const entry of config.pages) {
    expandPageEntry(entry, baseEnv, 1, 0);
  }

  const validAnchors = new Set(units.map((u) => u.anchor));
  for (const unit of units) {
    if (unit.page) sanitizeCellLinks(unit.page, validAnchors);
    if (unit.left) sanitizeCellLinks(unit.left, validAnchors);
    if (unit.right) sanitizeCellLinks(unit.right, validAnchors);
  }

  const warnings = collectGridFitWarnings(units, config.paper);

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
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}

function resolveTracksMm(tracks: TrackSpec[], totalMm: number): number[] {
  let fixed = 0;
  let frSum = 0;
  for (const t of tracks) {
    if (t.unit === "mm") fixed += t.value;
    else frSum += t.value;
  }
  const rem = Math.max(0, totalMm - fixed);
  const unitFr = frSum > 0 ? rem / frSum : 0;
  return tracks.map((t) => (t.unit === "mm" ? t.value : t.value * unitFr));
}

function collectGridFitWarnings(units: PlannedUnit[], paper: PaperConfig): PlanWarning[] {
  const warnings: PlanWarning[] = [];
  const seen = new Set<string>();
  const EPS = 0.15;

  const inspectCell = (cell: ResolvedCell, wMm: number, hMm: number, anchor: string): void => {
    if (cell.pattern && cell.pattern !== "blank" && cell.pattern_fit === "tile" && cell.spacing_mm > 0) {
      const step = cell.spacing_mm;
      const rawRemX = cell.pattern === "lined" ? 0 : wMm - Math.floor((wMm + 1e-6) / step) * step;
      const rawRemY = hMm - Math.floor((hMm + 1e-6) / step) * step;
      const remX = rawRemX > EPS && rawRemX < step - EPS ? rawRemX : 0;
      const remY = rawRemY > EPS && rawRemY < step - EPS ? rawRemY : 0;
      if (remX > 0 || remY > 0) {
        const key = `${cell.pattern}|${step.toFixed(2)}|${wMm.toFixed(1)}|${hMm.toFixed(1)}`;
        if (!seen.has(key)) {
          seen.add(key);
          warnings.push({
            code: "grid_remainder",
            unit_anchor: anchor,
            pattern: cell.pattern,
            spacing_mm: step,
            cell_width_mm: Number(wMm.toFixed(2)),
            cell_height_mm: Number(hMm.toFixed(2)),
            rem_x_mm: Number(remX.toFixed(2)),
            rem_y_mm: Number(remY.toFixed(2)),
            message: `${cell.pattern} grid (${step}mm) in ${wMm.toFixed(1)}×${hMm.toFixed(1)}mm cell leaves ${remX.toFixed(2)}×${remY.toFixed(2)}mm remainder (e.g. "${anchor}"). Size tracks in multiples of grid.spacing_mm or set pattern_fit: snap | center.`,
          });
        }
      }
    }
    for (const ch of cell.children) {
      if (ch.kind !== "table") continue;
      const iw = Math.max(0, wMm - ch.margin.left - ch.margin.right);
      const ih = Math.max(0, hMm - ch.margin.top - ch.margin.bottom);
      const tw = ch.width.unit === "mm" ? ch.width.value : iw * (ch.width.value / 100);
      const th = ch.height.unit === "mm" ? ch.height.value : ih * (ch.height.value / 100);
      const colWidths = resolveTracksMm(ch.col_tracks, tw);
      const rowHeights = resolveTracksMm(ch.row_tracks, th);
      for (let r = 0; r < ch.cells.length; r++) {
        let cCursor = 0;
        for (const sub of ch.cells[r]!) {
          if (cCursor >= colWidths.length) break;
          const cEnd = Math.min(colWidths.length, cCursor + sub.col_span);
          const rEnd = Math.min(rowHeights.length, r + sub.row_span);
          let cw = 0;
          for (let c = cCursor; c < cEnd; c++) cw += colWidths[c]!;
          let chH = 0;
          for (let rr = r; rr < rEnd; rr++) chH += rowHeights[rr]!;
          inspectCell(sub, cw, chH, anchor);
          cCursor = cEnd;
        }
      }
    }
  };

  for (const u of units) {
    if (u.page) inspectCell(u.page, paper.width_mm, paper.height_mm, u.anchor);
    if (u.left) inspectCell(u.left, paper.width_mm, paper.height_mm, u.anchor);
    if (u.right) inspectCell(u.right, paper.width_mm, paper.height_mm, u.anchor);
  }
  return warnings;
}
