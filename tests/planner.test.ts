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

  // Bad color
  assert.throws(() => resolveConfig({ theme: { accent: "#B84" } }), /theme\.accent/);

  // Fixed size overflow (> 172mm printable height on 94x188mm)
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

  // Context-bound block in wrong scope
  assert.throws(
    () => resolveConfig({ pages: [{ page: [{ block: "week_days", size: "1fr" }] }] }),
    /requires a "weekly" repeat loop/,
  );

  // Unknown token in header
  assert.throws(
    () =>
      resolveConfig({
        pages: [{ page: [{ block: "header", title: "Hello {{yr}}" }] }],
      }),
    /unknown token "\{\{yr\}\}"/,
  );

  // Exceeds 2-level container nesting (page -> row -> col -> row)
  assert.throws(
    () =>
      resolveConfig({
        pages: [
          {
            page: [
              {
                row: true,
                size: "1fr",
                items: [
                  {
                    col: true,
                    size: "1fr",
                    items: [{ block: "grid", size: "1fr" }],
                  },
                ],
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

test("leap year 2028 includes Feb 29 in habit_month and week_days", () => {
  const cfg = resolveConfig({ calendar: { year: 2028 } });
  const plan = buildJournalPlan(cfg);

  const febHabit = plan.units
    .flatMap((u) => findNodes(u.left, "habit_month"))
    .find((n) => n.kind === "habit_month" && n.days[0]?.month === 2);
  assert.ok(febHabit && febHabit.kind === "habit_month");
  assert.equal(febHabit.days.length, 29);
  assert.equal(febHabit.days[28]!.iso, "2028-02-29");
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

test("Typst compiles Block-Grid spread mode with row/col + tiling dot/lined/square grids", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-04", end_date: "2027-01-10" },
    paper: { preset: "hobonichi-weeks", page_mode: "spread" },
    pages: [
      {
        repeat: "monthly",
        items: [
          {
            name: "{{month_name}} Tracker",
            left: [
              { block: "header", title: "{{month_name}} {{year}}", next_link: "weeks" },
              { block: "habit_month", habits: ["Sleep", "Run"], blank_cols: 1, size: "1fr" },
            ],
            right: [
              { block: "header", title: "Focus" },
              { block: "checklist", title: "GOALS", rows: 3, size: "30mm" },
              { block: "grid", style: "dot", size: "1fr" },
            ],
          },
          {
            repeat: "weekly",
            name: "W{{iso_week}}",
            left: [
              { block: "header", title: "{{week_range}}", badge: "W{{iso_week}}", link_to: "month" },
              { block: "week_days", size: "1fr" },
              {
                row: true,
                size: "25mm",
                gap: "4mm",
                items: [
                  { block: "mini_calendar", size: "32mm" },
                  { block: "grid", title: "FOCUS", style: "lined", border: false, size: "1fr" },
                ],
              },
            ],
            right: [
              { block: "header", title: "Notes" },
              { block: "habit_week", habits: ["Water", "Read"], size: "22mm" },
              { block: "grid", style: "square", size: "1fr" },
            ],
          },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const pages = compilePlanWithTypst("block-spread", plan);
  assert.equal(pages, 2);
});

test("habit_month supports custom column widths (e.g. width: 2 for sleep hours)", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    pages: [
      {
        repeat: "monthly",
        page: [
          {
            block: "habit_month",
            habits: [{ name: "Sleep (hrs)", width: 2 }, "Exercise"],
            blank_cols: 1,
            size: "1fr",
          },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const hm = findNodes(plan.units[0]!.page, "habit_month")[0];
  assert.ok(hm && hm.kind === "habit_month");
  assert.deepEqual(hm.columns, [
    { name: "Sleep (hrs)", width: 2 },
    { name: "Exercise", width: 1 },
    { name: "", width: 1 },
  ]);

  assert.throws(
    () =>
      resolveConfig({
        pages: [
          {
            repeat: "monthly",
            page: [{ block: "habit_month", habits: [{ name: "Sleep", width: 0 }], size: "1fr" }],
          },
        ],
      }),
    /width/,
  );

  const pages = compilePlanWithTypst("habit-width-2", plan);
  assert.equal(pages, 1);
});

test("ISO week numbers match standard calendar values", () => {
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 1))), { week: 53, year: 2026 });
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 4))), { week: 1, year: 2027 });
});
