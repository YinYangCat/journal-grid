export type ExprValue =
  | number
  | string
  | boolean
  | null
  | ExprValue[]
  | { [key: string]: ExprValue };

export type ExprFn = (...args: ExprValue[]) => ExprValue;

export interface ExprEnv {
  vars: Record<string, ExprValue>;
  fns: Record<string, ExprFn>;
}

export class ExprError extends Error {
  readonly source: string;
  readonly pos: number;

  constructor(message: string, source: string, pos: number) {
    super(`${message} at position ${pos} in expression: ${source}`);
    this.name = "ExprError";
    this.source = source;
    this.pos = pos;
  }
}

// ---- Helpers ----

function isTruthy(val: ExprValue): boolean {
  if (val === null || val === false || val === 0 || val === "") return false;
  if (typeof val === "number" && Number.isNaN(val)) return false;
  return true;
}

function isPlainObject(val: ExprValue): val is { [key: string]: ExprValue } {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

function toDisplayString(val: ExprValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return JSON.stringify(val);
}

function assertNumber(val: ExprValue, context: string, source: string, pos: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    throw new ExprError(`Expected a finite number for ${context}, got ${describeValue(val)}`, source, pos);
  }
  return val;
}

function describeValue(val: ExprValue): string {
  if (val === null) return "null";
  if (Array.isArray(val)) return "array";
  return typeof val;
}

function requireArgCount(name: string, args: ExprValue[], min: number, max: number = min): void {
  if (args.length < min || args.length > max) {
    const expected = min === max ? `${min}` : `${min}..${max}`;
    throw new Error(`Function "${name}" expects ${expected} argument(s), got ${args.length}.`);
  }
}

function toNumArg(val: ExprValue, name: string, idx: number): number {
  if (typeof val !== "number" || !Number.isFinite(val)) {
    throw new Error(`Function "${name}" argument ${idx + 1} must be a finite number, got ${describeValue(val)}.`);
  }
  return val;
}

// ---- Built-in Utility Functions ----

export const BUILTIN_FNS: Record<string, ExprFn> = {
  slice(...args: ExprValue[]): ExprValue {
    requireArgCount("slice", args, 2, 3);
    const target = args[0]!;
    const start = toNumArg(args[1]!, "slice", 1);
    const end = args.length === 3 && args[2] !== null ? toNumArg(args[2]!, "slice", 2) : undefined;
    if (Array.isArray(target)) {
      return target.slice(start, end);
    }
    if (typeof target === "string") {
      return target.slice(start, end);
    }
    if (target === null) {
      return "";
    }
    throw new Error(`Function "slice" argument 1 must be a string or array, got ${describeValue(target)}.`);
  },

  upper(...args: ExprValue[]): ExprValue {
    requireArgCount("upper", args, 1);
    return toDisplayString(args[0]!).toUpperCase();
  },

  lower(...args: ExprValue[]): ExprValue {
    requireArgCount("lower", args, 1);
    return toDisplayString(args[0]!).toLowerCase();
  },

  pad2(...args: ExprValue[]): ExprValue {
    requireArgCount("pad2", args, 1);
    const n = Math.trunc(toNumArg(args[0]!, "pad2", 0));
    if (n < 0) {
      return `-${String(Math.abs(n)).padStart(2, "0")}`;
    }
    return String(n).padStart(2, "0");
  },

  len(...args: ExprValue[]): ExprValue {
    requireArgCount("len", args, 1);
    const x = args[0]!;
    if (x === null) return 0;
    if (typeof x === "string" || Array.isArray(x)) return x.length;
    if (isPlainObject(x)) return Object.keys(x).length;
    throw new Error(`Function "len" expects a string, array, object, or null, got ${describeValue(x)}.`);
  },

  min(...args: ExprValue[]): ExprValue {
    requireArgCount("min", args, 2, Infinity);
    const nums = args.map((a, i) => toNumArg(a, "min", i));
    return Math.min(...nums);
  },

  max(...args: ExprValue[]): ExprValue {
    requireArgCount("max", args, 2, Infinity);
    const nums = args.map((a, i) => toNumArg(a, "max", i));
    return Math.max(...nums);
  },

  floor(...args: ExprValue[]): ExprValue {
    requireArgCount("floor", args, 1);
    return Math.floor(toNumArg(args[0]!, "floor", 0));
  },

  ceil(...args: ExprValue[]): ExprValue {
    requireArgCount("ceil", args, 1);
    return Math.ceil(toNumArg(args[0]!, "ceil", 0));
  },

  str(...args: ExprValue[]): ExprValue {
    requireArgCount("str", args, 1);
    return toDisplayString(args[0]!);
  },

  num(...args: ExprValue[]): ExprValue {
    requireArgCount("num", args, 1);
    const x = args[0]!;
    if (typeof x === "number") {
      if (!Number.isFinite(x)) throw new Error(`Function "num" received non-finite number.`);
      return x;
    }
    if (typeof x === "boolean") return x ? 1 : 0;
    if (typeof x === "string") {
      const trimmed = x.trim();
      if (trimmed === "") throw new Error(`Function "num" cannot convert empty string to number.`);
      const n = Number(trimmed);
      if (!Number.isFinite(n)) throw new Error(`Function "num" cannot convert "${x}" to number.`);
      return n;
    }
    throw new Error(`Function "num" cannot convert ${describeValue(x)} to number.`);
  },
};

// ---- Tokenizer ----

type TokenKind =
  | "number"
  | "string"
  | "boolean"
  | "null"
  | "ident"
  | "op"
  | "lparen"
  | "rparen"
  | "lbracket"
  | "rbracket"
  | "dot"
  | "comma"
  | "eof";

interface Token {
  kind: TokenKind;
  value: string | number | boolean | null;
  pos: number;
}

const TWO_CHAR_OPS = new Set(["<=", ">=", "==", "!=", "&&", "||"]);
const ONE_CHAR_OPS = new Set(["+", "-", "*", "/", "%", "!", "<", ">"]);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i]!;

    // Whitespace
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      i++;
      continue;
    }

    // Numbers: int or float
    if (ch >= "0" && ch <= "9") {
      const start = i;
      while (i < len && source[i]! >= "0" && source[i]! <= "9") i++;
      if (i < len && source[i] === ".") {
        i++;
        if (i >= len || source[i]! < "0" || source[i]! > "9") {
          throw new ExprError("Malformed number literal (expected digit after '.')", source, start);
        }
        while (i < len && source[i]! >= "0" && source[i]! <= "9") i++;
      }
      const numVal = Number(source.slice(start, i));
      tokens.push({ kind: "number", value: numVal, pos: start });
      continue;
    }

    // Strings: single or double quoted with basic escapes
    if (ch === "'" || ch === '"') {
      const quote = ch;
      const start = i;
      i++;
      let out = "";
      let closed = false;
      while (i < len) {
        const c = source[i]!;
        if (c === "\\") {
          i++;
          if (i >= len) {
            throw new ExprError("Unterminated escape sequence in string literal", source, start);
          }
          const esc = source[i]!;
          switch (esc) {
            case "n":
              out += "\n";
              break;
            case "r":
              out += "\r";
              break;
            case "t":
              out += "\t";
              break;
            case "\\":
              out += "\\";
              break;
            case "'":
              out += "'";
              break;
            case '"':
              out += '"';
              break;
            default:
              out += esc;
              break;
          }
          i++;
          continue;
        }
        if (c === quote) {
          closed = true;
          i++;
          break;
        }
        out += c;
        i++;
      }
      if (!closed) {
        throw new ExprError("Unterminated string literal", source, start);
      }
      tokens.push({ kind: "string", value: out, pos: start });
      continue;
    }

    // Identifiers and keywords
    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_") {
      const start = i;
      while (
        i < len &&
        ((source[i]! >= "a" && source[i]! <= "z") ||
          (source[i]! >= "A" && source[i]! <= "Z") ||
          (source[i]! >= "0" && source[i]! <= "9") ||
          source[i] === "_")
      ) {
        i++;
      }
      const word = source.slice(start, i);
      if (word === "true") {
        tokens.push({ kind: "boolean", value: true, pos: start });
      } else if (word === "false") {
        tokens.push({ kind: "boolean", value: false, pos: start });
      } else if (word === "null") {
        tokens.push({ kind: "null", value: null, pos: start });
      } else {
        tokens.push({ kind: "ident", value: word, pos: start });
      }
      continue;
    }

    // Two-character operators
    if (i + 1 < len) {
      const two = source.slice(i, i + 2);
      if (TWO_CHAR_OPS.has(two)) {
        tokens.push({ kind: "op", value: two, pos: i });
        i += 2;
        continue;
      }
    }

    // Single-character operators
    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ kind: "op", value: ch, pos: i });
      i++;
      continue;
    }

    // Punctuation
    switch (ch) {
      case "(":
        tokens.push({ kind: "lparen", value: "(", pos: i++ });
        continue;
      case ")":
        tokens.push({ kind: "rparen", value: ")", pos: i++ });
        continue;
      case "[":
        tokens.push({ kind: "lbracket", value: "[", pos: i++ });
        continue;
      case "]":
        tokens.push({ kind: "rbracket", value: "]", pos: i++ });
        continue;
      case ".":
        tokens.push({ kind: "dot", value: ".", pos: i++ });
        continue;
      case ",":
        tokens.push({ kind: "comma", value: ",", pos: i++ });
        continue;
      default:
        throw new ExprError(`Unexpected character "${ch}"`, source, i);
    }
  }

  tokens.push({ kind: "eof", value: null, pos: len });
  return tokens;
}

// ---- AST ----

type AstNode =
  | { kind: "literal"; value: number | string | boolean | null; pos: number }
  | { kind: "ident"; name: string; pos: number }
  | { kind: "unary"; op: "!" | "-"; expr: AstNode; pos: number }
  | { kind: "binary"; op: string; left: AstNode; right: AstNode; pos: number }
  | { kind: "member"; target: AstNode; prop: string; pos: number }
  | { kind: "index"; target: AstNode; index: AstNode; pos: number }
  | { kind: "call"; name: string; args: AstNode[]; pos: number }
  | { kind: "if"; cond: AstNode; thenExpr: AstNode; elseExpr: AstNode; pos: number };

// ---- Recursive-Descent Parser ----

class Parser {
  private readonly tokens: Token[];
  private readonly source: string;
  private idx = 0;

  constructor(tokens: Token[], source: string) {
    this.tokens = tokens;
    this.source = source;
  }

  private peek(): Token {
    return this.tokens[this.idx]!;
  }

  private consume(): Token {
    return this.tokens[this.idx++]!;
  }

  private matchOp(...ops: string[]): Token | null {
    const tok = this.peek();
    if (tok.kind === "op" && typeof tok.value === "string" && ops.includes(tok.value)) {
      return this.consume();
    }
    return null;
  }

  private expect(kind: TokenKind, label: string): Token {
    const tok = this.peek();
    if (tok.kind !== kind) {
      throw new ExprError(`Expected ${label}, got ${tok.kind === "eof" ? "end of expression" : `"${String(tok.value)}"`}`, this.source, tok.pos);
    }
    return this.consume();
  }

  parse(): AstNode {
    if (this.peek().kind === "eof") {
      throw new ExprError("Empty expression", this.source, 0);
    }
    const node = this.parseOr();
    const trailing = this.peek();
    if (trailing.kind !== "eof") {
      throw new ExprError(`Unexpected token "${String(trailing.value)}"`, this.source, trailing.pos);
    }
    return node;
  }

  private parseOr(): AstNode {
    let left = this.parseAnd();
    let op: Token | null;
    while ((op = this.matchOp("||")) !== null) {
      const right = this.parseAnd();
      left = { kind: "binary", op: "||", left, right, pos: op.pos };
    }
    return left;
  }

  private parseAnd(): AstNode {
    let left = this.parseEquality();
    let op: Token | null;
    while ((op = this.matchOp("&&")) !== null) {
      const right = this.parseEquality();
      left = { kind: "binary", op: "&&", left, right, pos: op.pos };
    }
    return left;
  }

  private parseEquality(): AstNode {
    let left = this.parseComparison();
    let op: Token | null;
    while ((op = this.matchOp("==", "!=")) !== null) {
      const right = this.parseComparison();
      left = { kind: "binary", op: op.value as string, left, right, pos: op.pos };
    }
    return left;
  }

  private parseComparison(): AstNode {
    let left = this.parseAdditive();
    let op: Token | null;
    while ((op = this.matchOp("<", "<=", ">", ">=")) !== null) {
      const right = this.parseAdditive();
      left = { kind: "binary", op: op.value as string, left, right, pos: op.pos };
    }
    return left;
  }

  private parseAdditive(): AstNode {
    let left = this.parseMultiplicative();
    let op: Token | null;
    while ((op = this.matchOp("+", "-")) !== null) {
      const right = this.parseMultiplicative();
      left = { kind: "binary", op: op.value as string, left, right, pos: op.pos };
    }
    return left;
  }

  private parseMultiplicative(): AstNode {
    let left = this.parseUnary();
    let op: Token | null;
    while ((op = this.matchOp("*", "/", "%")) !== null) {
      const right = this.parseUnary();
      left = { kind: "binary", op: op.value as string, left, right, pos: op.pos };
    }
    return left;
  }

  private parseUnary(): AstNode {
    const op = this.matchOp("!", "-");
    if (op !== null) {
      const expr = this.parseUnary();
      return { kind: "unary", op: op.value as "!" | "-", expr, pos: op.pos };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): AstNode {
    let node = this.parsePrimary();
    while (true) {
      const tok = this.peek();
      if (tok.kind === "dot") {
        this.consume();
        const prop = this.expect("ident", "property name");
        node = { kind: "member", target: node, prop: prop.value as string, pos: prop.pos };
      } else if (tok.kind === "lbracket") {
        const bracketTok = this.consume();
        const index = this.parseOr();
        this.expect("rbracket", `"]"`);
        node = { kind: "index", target: node, index, pos: bracketTok.pos };
      } else {
        break;
      }
    }
    return node;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();

    if (tok.kind === "number" || tok.kind === "string" || tok.kind === "boolean" || tok.kind === "null") {
      this.consume();
      return { kind: "literal", value: tok.value, pos: tok.pos };
    }

    if (tok.kind === "lparen") {
      this.consume();
      const expr = this.parseOr();
      this.expect("rparen", `")"`);
      return expr;
    }

    if (tok.kind === "ident") {
      this.consume();
      const name = tok.value as string;
      if (this.peek().kind === "lparen") {
        this.consume(); // "("
        const args: AstNode[] = [];
        if (this.peek().kind !== "rparen") {
          args.push(this.parseOr());
          while (this.peek().kind === "comma") {
            this.consume();
            args.push(this.parseOr());
          }
        }
        this.expect("rparen", `")"`);
        if (name === "if") {
          if (args.length !== 3) {
            throw new ExprError(`Built-in "if" requires exactly 3 arguments (cond, thenExpr, elseExpr), got ${args.length}`, this.source, tok.pos);
          }
          return { kind: "if", cond: args[0]!, thenExpr: args[1]!, elseExpr: args[2]!, pos: tok.pos };
        }
        return { kind: "call", name, args, pos: tok.pos };
      }
      return { kind: "ident", name, pos: tok.pos };
    }

    throw new ExprError(
      `Unexpected ${tok.kind === "eof" ? "end of expression" : `token "${String(tok.value)}"`}`,
      this.source,
      tok.pos,
    );
  }
}

// ---- Evaluator ----

function evalNode(node: AstNode, env: ExprEnv, source: string): ExprValue {
  switch (node.kind) {
    case "literal":
      return node.value;

    case "ident": {
      if (!Object.prototype.hasOwnProperty.call(env.vars, node.name)) {
        throw new ExprError(`Unknown identifier "${node.name}"`, source, node.pos);
      }
      return env.vars[node.name]!;
    }

    case "unary": {
      const val = evalNode(node.expr, env, source);
      if (node.op === "!") return !isTruthy(val);
      return -assertNumber(val, 'unary "-"', source, node.pos);
    }

    case "binary": {
      // Short-circuiting logical operators
      if (node.op === "&&") {
        const left = evalNode(node.left, env, source);
        return isTruthy(left) ? evalNode(node.right, env, source) : left;
      }
      if (node.op === "||") {
        const left = evalNode(node.left, env, source);
        return isTruthy(left) ? left : evalNode(node.right, env, source);
      }

      const left = evalNode(node.left, env, source);
      const right = evalNode(node.right, env, source);

      switch (node.op) {
        case "==":
          return left === right;
        case "!=":
          return left !== right;
        case "+": {
          if (typeof left === "string" || typeof right === "string") {
            return toDisplayString(left) + toDisplayString(right);
          }
          return assertNumber(left, '"+"', source, node.pos) + assertNumber(right, '"+"', source, node.pos);
        }
        case "-":
          return assertNumber(left, '"-"', source, node.pos) - assertNumber(right, '"-"', source, node.pos);
        case "*":
          return assertNumber(left, '"*"', source, node.pos) * assertNumber(right, '"*"', source, node.pos);
        case "/": {
          const a = assertNumber(left, '"/"', source, node.pos);
          const b = assertNumber(right, '"/"', source, node.pos);
          if (b === 0) throw new ExprError("Division by zero", source, node.pos);
          return a / b;
        }
        case "%": {
          const a = assertNumber(left, '"%"', source, node.pos);
          const b = assertNumber(right, '"%"', source, node.pos);
          if (b === 0) throw new ExprError("Modulo by zero", source, node.pos);
          return a % b;
        }
        case "<":
        case "<=":
        case ">":
        case ">=": {
          if (typeof left === "number" && typeof right === "number") {
            if (node.op === "<") return left < right;
            if (node.op === "<=") return left <= right;
            if (node.op === ">") return left > right;
            return left >= right;
          }
          if (typeof left === "string" && typeof right === "string") {
            if (node.op === "<") return left < right;
            if (node.op === "<=") return left <= right;
            if (node.op === ">") return left > right;
            return left >= right;
          }
          throw new ExprError(
            `Cannot compare ${describeValue(left)} and ${describeValue(right)} with "${node.op}"`,
            source,
            node.pos,
          );
        }
        default:
          throw new ExprError(`Unknown binary operator "${node.op}"`, source, node.pos);
      }
    }

    case "member": {
      const target = evalNode(node.target, env, source);
      if (!isPlainObject(target)) {
        throw new ExprError(
          `Cannot access property ".${node.prop}" on ${describeValue(target)}`,
          source,
          node.pos,
        );
      }
      if (!Object.prototype.hasOwnProperty.call(target, node.prop)) {
        return null;
      }
      return target[node.prop] ?? null;
    }

    case "index": {
      const target = evalNode(node.target, env, source);
      const index = evalNode(node.index, env, source);

      if (Array.isArray(target)) {
        if (typeof index !== "number" || !Number.isInteger(index)) {
          throw new ExprError(
            `Array index must be an integer, got ${describeValue(index)}`,
            source,
            node.pos,
          );
        }
        if (index < 0 || index >= target.length) return null;
        return target[index] ?? null;
      }

      if (isPlainObject(target)) {
        if (typeof index !== "string" && typeof index !== "number") {
          throw new ExprError(
            `Object index must be a string or number, got ${describeValue(index)}`,
            source,
            node.pos,
          );
        }
        const key = String(index);
        if (!Object.prototype.hasOwnProperty.call(target, key)) return null;
        return target[key] ?? null;
      }

      throw new ExprError(`Cannot index into ${describeValue(target)}`, source, node.pos);
    }

    case "if": {
      const cond = evalNode(node.cond, env, source);
      return isTruthy(cond)
        ? evalNode(node.thenExpr, env, source)
        : evalNode(node.elseExpr, env, source);
    }

    case "call": {
      const fn = Object.prototype.hasOwnProperty.call(env.fns, node.name)
        ? env.fns[node.name]
        : Object.prototype.hasOwnProperty.call(BUILTIN_FNS, node.name)
          ? BUILTIN_FNS[node.name]
          : undefined;
      if (!fn) {
        throw new ExprError(`Unknown function "${node.name}"`, source, node.pos);
      }
      const args = node.args.map((arg) => evalNode(arg, env, source));
      try {
        return fn(...args);
      } catch (err) {
        if (err instanceof ExprError) throw err;
        const msg = err instanceof Error ? err.message : String(err);
        throw new ExprError(msg, source, node.pos);
      }
    }
  }
}

export function evaluateExpr(source: string, env: ExprEnv): ExprValue {
  const tokens = tokenize(source);
  const parser = new Parser(tokens, source);
  const ast = parser.parse();
  return evalNode(ast, env, source);
}

// ---- Template Evaluator ----

interface MustacheBlock {
  start: number; // index of first '{'
  end: number; // index right after second '}'
  expr: string;
}

function findMustacheBlocks(raw: string): MustacheBlock[] {
  const blocks: MustacheBlock[] = [];
  let i = 0;
  const len = raw.length;

  while (i < len) {
    const open = raw.indexOf("{{", i);
    if (open === -1) break;

    let j = open + 2;
    let inQuote: "'" | '"' | null = null;
    let close = -1;

    while (j < len) {
      const c = raw[j]!;
      if (inQuote !== null) {
        if (c === "\\") {
          j += 2;
          continue;
        }
        if (c === inQuote) {
          inQuote = null;
        }
        j++;
        continue;
      }
      if (c === "'" || c === '"') {
        inQuote = c;
        j++;
        continue;
      }
      if (c === "}" && j + 1 < len && raw[j + 1] === "}") {
        close = j;
        break;
      }
      j++;
    }

    if (close === -1) {
      throw new ExprError('Unclosed "{{" template block', raw, open);
    }

    blocks.push({
      start: open,
      end: close + 2,
      expr: raw.slice(open + 2, close),
    });
    i = close + 2;
  }

  return blocks;
}

export function evaluateTemplate(raw: unknown, env: ExprEnv): ExprValue {
  if (typeof raw !== "string") {
    return raw as ExprValue;
  }

  const blocks = findMustacheBlocks(raw);
  if (blocks.length === 0) {
    return raw;
  }

  if (blocks.length === 1) {
    const b = blocks[0]!;
    if (raw.slice(0, b.start).trim() === "" && raw.slice(b.end).trim() === "") {
      return evaluateExpr(b.expr, env);
    }
  }

  let out = "";
  let cursor = 0;
  for (const b of blocks) {
    out += raw.slice(cursor, b.start);
    const val = evaluateExpr(b.expr, env);
    out += val === null || val === undefined ? "" : toDisplayString(val);
    cursor = b.end;
  }
  out += raw.slice(cursor);
  return out;
}
