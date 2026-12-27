import assert from "node:assert/strict";
import test from "node:test";
import {
  ExprError,
  evaluateExpr,
  evaluateTemplate,
  type ExprEnv,
  type ExprValue,
} from "../src/expr.js";

function makeEnv(
  vars: Record<string, ExprValue> = {},
  fns: ExprEnv["fns"] = {},
): ExprEnv {
  return { vars, fns };
}

test("literals: integers, floats, strings with escapes, booleans, null", () => {
  const env = makeEnv();
  assert.equal(evaluateExpr("42", env), 42);
  assert.equal(evaluateExpr("3.14", env), 3.14);
  assert.equal(evaluateExpr("0.5", env), 0.5);
  assert.equal(evaluateExpr("'hello'", env), "hello");
  assert.equal(evaluateExpr('"world"', env), "world");
  assert.equal(evaluateExpr('"a\\nb\\tc\\"d\\\\e"', env), 'a\nb\tc"d\\e');
  assert.equal(evaluateExpr("'it\\'s ok'", env), "it's ok");
  assert.equal(evaluateExpr("true", env), true);
  assert.equal(evaluateExpr("false", env), false);
  assert.equal(evaluateExpr("null", env), null);
});

test("operator precedence and parentheses", () => {
  const env = makeEnv();
  assert.equal(evaluateExpr("1 + 2 * 3", env), 7);
  assert.equal(evaluateExpr("(1 + 2) * 3", env), 9);
  assert.equal(evaluateExpr("10 - 3 - 2", env), 5);
  assert.equal(evaluateExpr("20 / 4 * 2", env), 10);
  assert.equal(evaluateExpr("10 % 3", env), 1);
  assert.equal(evaluateExpr("-5 + 2", env), -3);
  assert.equal(evaluateExpr("-(2 + 3)", env), -5);
  assert.equal(evaluateExpr("--4", env), 4);
  assert.equal(evaluateExpr("!false", env), true);
  assert.equal(evaluateExpr("!true", env), false);
  assert.equal(evaluateExpr("!!1", env), true);
  assert.equal(evaluateExpr("1 + 2 == 3 && 4 > 2", env), true);
  assert.equal(evaluateExpr("1 == 2 || 2 < 3 && 3 <= 3", env), true);
  assert.equal(evaluateExpr("5 >= 5 && 5 != 6", env), true);
  assert.equal(evaluateExpr('"abc" < "abd"', env), true);
});

test("string concatenation when either side of + is a string", () => {
  const env = makeEnv({ year: 2027, month: 3 });
  assert.equal(evaluateExpr('"m-" + year + "-" + pad2(month)', env), "m-2027-03");
  assert.equal(evaluateExpr('year + "!"', env), "2027!");
  assert.equal(evaluateExpr('"x" + null', env), "x");
});

test("lazy if(cond, thenExpr, elseExpr) only evaluates the chosen branch", () => {
  const calls: string[] = [];
  const env = makeEnv(
    { ok: true, nope: false },
    {
      track(label) {
        calls.push(String(label));
        return label;
      },
    },
  );

  // Side-effect spy proves untaken branch is never called
  assert.equal(evaluateExpr('if(ok, track("then"), track("else"))', env), "then");
  assert.deepEqual(calls, ["then"]);

  calls.length = 0;
  assert.equal(evaluateExpr('if(nope, track("then"), track("else"))', env), "else");
  assert.deepEqual(calls, ["else"]);

  // Untaken branch with division by zero or unknown identifier does not throw
  assert.equal(evaluateExpr("if(true, 42, 1 / 0)", env), 42);
  assert.equal(evaluateExpr("if(false, unknown_var, 99)", env), 99);
});

test("short-circuit && and || do not evaluate right side when short-circuited", () => {
  let rightCalled = false;
  const env = makeEnv(
    {},
    {
      boom() {
        rightCalled = true;
        return true;
      },
    },
  );

  assert.equal(evaluateExpr("false && boom()", env), false);
  assert.equal(rightCalled, false);

  assert.equal(evaluateExpr("true || boom()", env), true);
  assert.equal(rightCalled, false);
});

test("dot access and bracket indexing on arrays and plain objects (KV maps)", () => {
  const env = makeEnv({
    idx: 1,
    calendar: {
      month_names: { "1": "January", "2": "February", "12": "December" },
      day_short: { "0": "Sun", "1": "Mon" },
    },
    items: ["alpha", "beta", "gamma"],
    nested: { a: { b: { c: 7 } } },
  });

  assert.equal(evaluateExpr("calendar.month_names[1]", env), "January");
  assert.equal(evaluateExpr('calendar.month_names["2"]', env), "February");
  assert.equal(evaluateExpr("calendar.month_names[idx + 1]", env), "February");
  assert.equal(evaluateExpr("calendar.month_names[99]", env), null);
  assert.equal(evaluateExpr("items[0]", env), "alpha");
  assert.equal(evaluateExpr("items[idx]", env), "beta");
  assert.equal(evaluateExpr("items[5]", env), null);
  assert.equal(evaluateExpr("nested.a.b.c", env), 7);
  assert.equal(evaluateExpr("nested.a.missing", env), null);

  // Prototype properties are not exposed
  assert.equal(evaluateExpr('calendar["constructor"]', env), null);
  assert.equal(evaluateExpr("calendar.toString", env), null);
});

test("built-in utility functions and env.fns override", () => {
  const env = makeEnv({ arr: [10, 20, 30, 40], obj: { a: 1, b: 2 } });

  assert.equal(evaluateExpr('slice("Monday", 0, 2)', env), "Mo");
  assert.equal(evaluateExpr('slice("Monday", 3)', env), "day");
  assert.deepEqual(evaluateExpr("slice(arr, 1, 3)", env), [20, 30]);
  assert.equal(evaluateExpr('upper("Mon")', env), "MON");
  assert.equal(evaluateExpr('lower("MON")', env), "mon");
  assert.equal(evaluateExpr("pad2(4)", env), "04");
  assert.equal(evaluateExpr("pad2(12)", env), "12");
  assert.equal(evaluateExpr('len("hello")', env), 5);
  assert.equal(evaluateExpr("len(arr)", env), 4);
  assert.equal(evaluateExpr("len(obj)", env), 2);
  assert.equal(evaluateExpr("len(null)", env), 0);
  assert.equal(evaluateExpr("min(3, 9)", env), 3);
  assert.equal(evaluateExpr("max(3, 9)", env), 9);
  assert.equal(evaluateExpr("floor(3.9)", env), 3);
  assert.equal(evaluateExpr("ceil(3.1)", env), 4);
  assert.equal(evaluateExpr("str(42)", env), "42");
  assert.equal(evaluateExpr("str(null)", env), "");
  assert.equal(evaluateExpr('num("42.5")', env), 42.5);
  assert.equal(evaluateExpr("num(true)", env), 1);

  // env.fns overrides built-ins
  const overrideEnv = makeEnv({}, { upper: () => "OVERRIDDEN" });
  assert.equal(evaluateExpr('upper("hi")', overrideEnv), "OVERRIDDEN");
});

test("evaluateTemplate returns typed values for single mustache blocks and interpolated strings otherwise", () => {
  const env = makeEnv({
    n: 12,
    flag: true,
    empty: null,
    colors: ["#FF0000", "#00FF00"],
    name: "Jan",
  });

  // Single mustache block (with optional surrounding whitespace) -> typed
  assert.equal(evaluateTemplate("{{ n }}", env), 12);
  assert.equal(evaluateTemplate("  {{ n + 1 }}  ", env), 13);
  assert.equal(evaluateTemplate("{{ flag }}", env), true);
  assert.equal(evaluateTemplate("{{ empty }}", env), null);
  assert.deepEqual(evaluateTemplate("{{ colors }}", env), ["#FF0000", "#00FF00"]);

  // Surrounding text or multiple mustache blocks -> interpolated string
  assert.equal(evaluateTemplate("Month: {{ name }} ({{ n }})", env), "Month: Jan (12)");
  assert.equal(evaluateTemplate("{{ name }} {{ n }}", env), "Jan 12");
  assert.equal(evaluateTemplate("prefix-{{ empty }}-suffix", env), "prefix--suffix");

  // Plain strings without mustache and non-strings pass through unchanged
  assert.equal(evaluateTemplate("plain text", env), "plain text");
  assert.equal(evaluateTemplate(42, env), 42);
  assert.equal(evaluateTemplate(false, env), false);
  assert.equal(evaluateTemplate(null, env), null);
});

test("error messages include expression source and position", () => {
  const env = makeEnv({ x: 1 });

  assert.throws(
    () => evaluateExpr("x + missing_var", env),
    (err: unknown) =>
      err instanceof ExprError &&
      err.pos === 4 &&
      err.source === "x + missing_var" &&
      /Unknown identifier "missing_var"/.test(err.message),
  );

  assert.throws(
    () => evaluateExpr("1 + * 2", env),
    (err: unknown) =>
      err instanceof ExprError && err.pos === 4 && err.source === "1 + * 2",
  );

  assert.throws(
    () => evaluateExpr("no_such_fn(1)", env),
    (err: unknown) =>
      err instanceof ExprError &&
      err.pos === 0 &&
      /Unknown function "no_such_fn"/.test(err.message),
  );

  assert.throws(
    () => evaluateExpr("if(true, 1)", env),
    (err: unknown) =>
      err instanceof ExprError && /requires exactly 3 arguments/.test(err.message),
  );

  assert.throws(
    () => evaluateExpr("10 / 0", env),
    (err: unknown) => err instanceof ExprError && /Division by zero/.test(err.message),
  );

  assert.throws(
    () => evaluateExpr("'unterminated", env),
    (err: unknown) => err instanceof ExprError && /Unterminated string/.test(err.message),
  );

  assert.throws(
    () => evaluateTemplate("Hello {{ x", env),
    (err: unknown) => err instanceof ExprError && /Unclosed "\{\{"/.test(err.message),
  );
});
