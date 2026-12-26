import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildJournalPlan, getIsoWeek } from "../src/planner.js";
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

test("resolveConfig applies hobonichi-weeks defaults and validates ranges, colors, and sections", () => {
  const cfg = resolveConfig({ calendar: { year: 2027 } });
  assert.equal(cfg.paper.width_mm, 94);
  assert.equal(cfg.paper.height_mm, 188);
  assert.equal(cfg.calendar.start_date, "2027-01-01");
  assert.equal(cfg.calendar.end_date, "2027-12-31");
  assert.equal(cfg.calendar.week_start, "monday");

  assert.throws(() =>
    resolveConfig({ calendar: { year: 2027, start_date: "2027-05-10", end_date: "2027-05-01" } }),
  );
  assert.throws(() =>
    resolveConfig({ calendar: { year: 2027, start_date: "2027-02-29" } }),
  );
  assert.throws(() =>
    resolveConfig({
      paper: { preset: "custom", width_mm: 40, height_mm: 100, margins_mm: { top: 5, bottom: 5, inner: 15, outer: 15 } },
    }),
  );
  assert.throws(
    () => resolveConfig({ theme: { accent: "#B84" } }),
    /theme\.accent/,
  );
  assert.throws(
    () => resolveConfig({ sections: [{ type: "weekly" } as never] }),
    /sections\[0\]\.type/,
  );
  assert.throws(
    () => resolveConfig({ sections: [{ type: "monthly_loop", items: [] }] }),
    /sections\[0\]\.items/,
  );
});

test("full year 2027 covers every day once with zero gaps or duplicate weeks", () => {
  const cfg = resolveConfig({ calendar: { year: 2027, week_start: "monday" } });
  const plan = buildJournalPlan(cfg);

  const trackers = plan.spreads.filter((s) => s.kind === "monthly_tracker");
  assert.equal(trackers.length, 12);

  const weekSpreads = plan.spreads.filter((s) => s.kind === "weekly_hobonichi");
  const seenWeekIds = new Set<string>();
  const covered2027Days = new Set<string>();

  for (const s of weekSpreads) {
    assert.ok(!seenWeekIds.has(s.week.id), `duplicate week ${s.week.id}`);
    seenWeekIds.add(s.week.id);
    assert.equal(s.week.days.length, 7);
    assert.equal(s.week.days[0]!.weekday, 1, "Monday start");
    for (const d of s.week.days) {
      if (d.year === 2027) {
        assert.ok(!covered2027Days.has(d.iso), `duplicate day ${d.iso}`);
        covered2027Days.add(d.iso);
      }
    }
  }

  assert.equal(covered2027Days.size, 365, "all 365 days of 2027 covered");
});

test("leap year 2028 includes Feb 29 in both tracker and weekly spread", () => {
  const cfg = resolveConfig({ calendar: { year: 2028 } });
  const plan = buildJournalPlan(cfg);

  const febTracker = plan.spreads.find(
    (s) => s.kind === "monthly_tracker" && s.month === 2,
  );
  if (!febTracker || febTracker.kind !== "monthly_tracker") {
    assert.fail("Expected February monthly_tracker spread");
  }
  assert.equal(febTracker.days.length, 29);
  assert.equal(febTracker.days[28]!.iso, "2028-02-29");

  const hasFeb29Week = plan.spreads.some(
    (s) => s.kind === "weekly_hobonichi" && s.week.days.some((d) => d.iso === "2028-02-29"),
  );
  assert.equal(hasFeb29Week, true);
});

test("sunday week_start aligns all weekly spreads to Sunday", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31", week_start: "sunday" },
  });
  const plan = buildJournalPlan(cfg);
  const weekSpreads = plan.spreads.filter((s) => s.kind === "weekly_hobonichi");
  assert.ok(weekSpreads.length >= 5);
  for (const s of weekSpreads) {
    assert.equal(s.week.days[0]!.weekday, 0, "Sunday start");
  }
});

test("1-month pilot clamps boundary week so Jan 1–3, 2027 are not dropped", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31", week_start: "monday" },
  });
  const plan = buildJournalPlan(cfg);
  const weekSpreads = plan.spreads.filter((s) => s.kind === "weekly_hobonichi");

  const coveredJanDays = new Set<string>();
  for (const s of weekSpreads) {
    for (const d of s.week.days) {
      if (d.in_range) coveredJanDays.add(d.iso);
    }
  }
  assert.equal(coveredJanDays.size, 31, "all 31 days of Jan 2027 covered");
  assert.ok(coveredJanDays.has("2027-01-01"));
  assert.ok(coveredJanDays.has("2027-01-31"));
});

test("anchor safety prevents broken or duplicate labels when sections are omitted or repeated", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    sections: [
      { type: "cover", title: "Cover 1" },
      { type: "cover", title: "Cover 2" },
      { type: "yearly_overview", columns: 2 },
      { type: "notes", count: 1, title: "A" },
      { type: "notes", count: 1, title: "B" },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const anchors = plan.spreads.map((s) => s.anchor);
  assert.equal(new Set(anchors).size, anchors.length, "all anchors unique");

  const yearly = plan.spreads.find((s) => s.kind === "yearly_overview");
  assert.ok(yearly && yearly.kind === "yearly_overview");
  assert.equal(yearly.months[0]!.target_anchor, null, "no broken link when monthly_loop omitted");

  // Compiles cleanly in Typst with zero missing-label or duplicate-label errors
  const pages = compilePlanWithTypst("anchor-safety", plan);
  assert.equal(pages, 5);
});

test("Typst compiles spread mode and split_tracker_notes with exact page counts", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-04", end_date: "2027-01-10" },
    paper: { preset: "hobonichi-weeks", page_mode: "spread" },
    grid: { style: "dot", pitch_mm: 4 },
    sections: [
      {
        type: "monthly_loop",
        items: [
          { type: "monthly_tracker", habits: ["Sleep", "Run"], blank_rows: 1 },
          {
            type: "weekly_hobonichi",
            right_page: {
              layout: "split_tracker_notes",
              mini_habits: ["Water", "Stretch", "Read"],
            },
          },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  // In spread mode, 1 monthly_tracker spread + 1 weekly spread = 2 wide PDF pages
  const pages = compilePlanWithTypst("spread-and-split", plan);
  assert.equal(pages, 2);
});

test("ISO week numbers match standard calendar values", () => {
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 1))), { week: 53, year: 2026 });
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 4))), { week: 1, year: 2027 });
});
