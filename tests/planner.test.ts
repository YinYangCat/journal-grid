import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildJournalPlan, getIsoWeek, type ResolvedNode } from "../src/planner.js";
import { resolveConfig } from "../src/schema.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function compilePlanWithTypst(name: string, plan: ReturnType<typeof buildJournalPlan>): number {
  const testDir = path.join(REPO_ROOT, "out", ".test");
  mkdirSync(testDir, { recursive: true });
  const planPath = path.join(testDir, `${name}.plan.json`);
  const pdfPath = path.join(testDir, `${name}.pdf`);
  writeFileSync(planPath, JSON.stringify(plan), "utf8");

  const relPlan = "/" + path.relative(REPO_ROOT, planPath).split(path.sep).join("/");
  execFileSync("typst", [
    "compile",
    "--root",
    REPO_ROOT,
    "--font-path",
    path.join(REPO_ROOT, "assets", "fonts"),
    "--ignore-system-fonts",
    "--input",
    `plan=${relPlan}`,
    path.join(REPO_ROOT, "templates", "main.typ"),
    pdfPath,
  ]);

  const info = execFileSync("pdfinfo", [pdfPath], { encoding: "utf8" });
  const match = info.match(/^Pages:\s+(\d+)/m);
  rmSync(planPath, { force: true });
  rmSync(pdfPath, { force: true });
  return match ? Number(match[1]) : 0;
}

function findNodes(nodes: ResolvedNode[] | undefined, kind: ResolvedNode["kind"]): ResolvedNode[] {
  if (!nodes) return [];
  const out: ResolvedNode[] = [];
  for (const n of nodes) {
    if (n.kind === kind) out.push(n);
    if (n.kind === "container") out.push(...findNodes(n.items, kind));
  }
  return out;
}

test("resolveConfig validates sizes, nesting depth, block scopes, tokens, and hex colors", () => {
  const cfg = resolveConfig({ calendar: { year: 2027 } });
  assert.equal(cfg.paper.width_mm, 94);
  assert.equal(cfg.paper.height_mm, 188);

  assert.throws(() => resolveConfig({ theme: { accent: "#B84" } }), /theme\.accent/);

  assert.throws(
    () =>
      resolveConfig({
        pages: [
          {
            page: [
              { block: "grid", size: "100mm" },
              { block: "grid", size: "100mm" },
            ],
          },
        ],
      }),
    /exceeds the available/,
  );

  assert.throws(
    () => resolveConfig({ pages: [{ page: [{ block: "week_days", size: "1fr" }] }] }),
    /requires a "weekly" repeat loop/,
  );

  assert.throws(
    () =>
      resolveConfig({
        pages: [
          {
            page: [{ block: "table", rows: "days_of_month", columns: ["Sleep"], size: "1fr" }],
          },
        ],
      }),
    /requires a "monthly" repeat loop/,
  );

  assert.throws(
    () => resolveConfig({ pages: [{ page: [{ block: "header", title: "Hello {{yr}}" }] }] }),
    /unknown token "\{\{yr\}\}"/,
  );

  assert.throws(
    () =>
      resolveConfig({
        pages: [
          {
            page: [
              {
                row: true,
                size: "1fr",
                items: [{ col: true, size: "1fr", items: [{ block: "grid", size: "1fr" }] }],
              },
            ],
          },
        ],
      }),
    /maximum container nesting depth/,
  );
});

test("full year 2027 covers all 365 days once with zero gaps or duplicates", () => {
  const cfg = resolveConfig({ calendar: { year: 2027, week_start: "monday" } });
  const plan = buildJournalPlan(cfg);

  const covered = new Set<string>();
  let weekCount = 0;
  for (const u of plan.units) {
    const wd = findNodes(u.left, "week_days");
    for (const node of wd) {
      if (node.kind !== "week_days") continue;
      weekCount++;
      assert.equal(node.days.length, 7);
      assert.equal(node.days[0]!.weekday, 1);
      for (const d of node.days) {
        if (d.year === 2027) {
          assert.ok(!covered.has(d.iso), `duplicate ${d.iso}`);
          covered.add(d.iso);
        }
      }
    }
  }
  assert.equal(covered.size, 365);
  assert.ok(weekCount >= 52);
});

test("leap year 2028 includes 29 rows in February days_of_month table", () => {
  const cfg = resolveConfig({ calendar: { year: 2028 } });
  const plan = buildJournalPlan(cfg);

  const tables = plan.units.flatMap((u) => findNodes(u.left, "table"));
  const febTable = tables[1];
  assert.ok(febTable && febTable.kind === "table");
  assert.equal(febTable.rows.length, 29);
  assert.equal(febTable.rows[28]!.label, "29");
});

test("table supports recursive nested columns, thick group dividers, fractional blank widths, and blank logs", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    pages: [
      {
        repeat: "monthly",
        left: [
          { block: "header", title: "{{month_name}} {{year}}" },
          {
            block: "table",
            rows: "days_of_month",
            size: "1fr",
            columns: [
              {
                name: "Good Habits",
                columns: [
                  { name: "Body", columns: [{ name: "Sleep", width: 2 }, "Run"] },
                  "Read",
                ],
              },
              { name: "", width: 0.4 },
              { name: "Bad Habits", columns: ["Late Night", "Scroll"] },
            ],
          },
        ],
        right: [
          { block: "header", title: "Expense Log" },
          {
            block: "table",
            rows: 10,
            size: "80mm",
            columns: [
              { name: "Date", width: 1 },
              { name: "Item", width: 4 },
              { name: "Cost", width: 2 },
            ],
          },
          { block: "grid", style: "dot", size: "1fr" },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const leftTable = findNodes(plan.units[0]!.left, "table")[0];
  assert.ok(leftTable && leftTable.kind === "table");
  assert.equal(leftTable.header_levels.length, 2);
  assert.deepEqual(leftTable.header_levels[0], [
    { name: "Good Habits", start_index: 0, span: 3 },
    { name: "Bad Habits", start_index: 4, span: 2 },
  ]);
  assert.deepEqual(leftTable.header_levels[1], [
    { name: "Body", start_index: 0, span: 2 },
  ]);
  assert.equal(leftTable.columns[3]!.width, 0.4);
  assert.equal(leftTable.columns[4]!.thick_left, true);

  const pages = compilePlanWithTypst("table-recursive-columns", plan);
  assert.equal(pages, 2);
});

test("anchor safety + Typst compilation for standalone pages without monthly loop", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    pages: [
      { name: "Cover", page: [{ block: "cover", title: "My Book" }] },
      {
        name: "Overview",
        page: [
          { block: "header", title: "{{year}} Overview" },
          { block: "yearly_grid", columns: 2, size: "1fr" },
        ],
      },
      {
        name: "Grid",
        count: 2,
        page: [
          { block: "header", title: "Notes", link_to: "overview" },
          { block: "grid", style: "dot", size: "1fr" },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const anchors = plan.units.map((u) => u.anchor);
  assert.equal(new Set(anchors).size, anchors.length);

  const pages = compilePlanWithTypst("block-standalone", plan);
  assert.equal(pages, 4);
});

test("ISO week numbers match standard calendar values", () => {
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 1))), { week: 53, year: 2026 });
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 4))), { week: 1, year: 2027 });
});
