import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { parseIcsEvents } from "../src/ics.js";
import {
  buildJournalPlan,
  isoWeekNumber,
  parseIsoDate,
  type ResolvedCell,
  type ResolvedTable,
  type ResolvedTextItem,
} from "../src/planner.js";
import { type DeepPartial, type JournalConfig, resolveConfig } from "../src/schema.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function compilePlanToPdf(plan: ReturnType<typeof buildJournalPlan>, tag: string): number {
  const dir = path.join(REPO_ROOT, "out", ".test-tmp");
  mkdirSync(dir, { recursive: true });
  const planPath = path.join(dir, `${tag}.plan.json`);
  const pdfPath = path.join(dir, `${tag}.pdf`);
  writeFileSync(planPath, JSON.stringify(plan), "utf8");
  const relPlan = "/" + path.relative(REPO_ROOT, planPath).split(path.sep).join("/");

  try {
    execFileSync(
      "typst",
      [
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
      ],
      { stdio: "pipe" },
    );
    const info = execFileSync("pdfinfo", [pdfPath], { encoding: "utf8" });
    const match = /Pages:\s+(\d+)/.exec(info);
    assert.ok(match, `pdfinfo did not report page count:\n${info}`);
    return Number(match[1]);
  } finally {
    rmSync(planPath, { force: true });
    rmSync(pdfPath, { force: true });
  }
}

function findFirstTable(cell: ResolvedCell): ResolvedTable | null {
  for (const ch of cell.children) {
    if (ch.kind === "table") return ch;
  }
  return null;
}

test("resolveConfig validates [0,1] alignment, preset scope, tokens, hex colors, and reserved calendar bg", () => {
  assert.throws(
    () =>
      resolveConfig({
        pages: [{ page: { text: "Hi", x_align: 1.5 } }],
      }),
    /x_align must be a number in \[0, 1\]/,
  );

  assert.throws(
    () =>
      resolveConfig({
        pages: [{ page: { fill: "week_days" } }],
      }),
    /can only be used inside repeat: weekly/,
  );

  assert.throws(
    () =>
      resolveConfig({
        pages: [{ name: "{{iso_week}}", page: { text: "Hi" } }],
      }),
    /Invalid token/,
  );

  assert.throws(
    () =>
      resolveConfig({
        theme: { accent: "red" },
      }),
    /6-digit hex color/,
  );

  assert.throws(
    () =>
      resolveConfig({
        calendar: {
          ics: [{ name: "Bad", url: "https://example.com/a.ics", bg_color: "#B84A39" }],
        },
      }),
    /reserved day font color/,
  );
});

test("top-down inheritance and Ergogen column -> row single-cell overrides work cleanly", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    pages: [
      {
        repeat: "monthly",
        page: {
          table: {
            rows: "days_of_month",
            text_color: "#222222",
            columns: {
              "Good Habits": {
                border: { right: "thick" },
                label: "vertical",
                columns: {
                  Sleep: {
                    width: 2,
                    label: "horizontal",
                    bg_color: "#FAFAFA",
                    rows: {
                      "1": {
                        bg_color: "#FDE2D8",
                        text: "8.5",
                        x_align: 0.5,
                        y_align: 0.5,
                        text_color: "#B84A39",
                        text_style: "bold",
                      },
                    },
                  },
                  Ran: {},
                },
              },
              "Bad Habits": {
                columns: {
                  Scroll: { label: "vertical" },
                },
              },
            },
          },
        },
      },
    ],
  });

  const plan = buildJournalPlan(cfg);
  assert.equal(plan.units.length, 1);
  const rootTbl = findFirstTable(plan.units[0]!.page!)!;
  const trackerTbl = findFirstTable(rootTbl.cells[0]![0]!)!;

  // Row 0: group header tier ("GOOD HABITS" col_span=2, "BAD HABITS" col_span=1)
  assert.equal(trackerTbl.cells[0]![1]!.col_span, 2);
  assert.equal((trackerTbl.cells[0]![1]!.children[0] as ResolvedTextItem).text, "GOOD HABITS");
  assert.equal(trackerTbl.cells[0]![1]!.border.right, "thick");

  // Row 1: leaf column headers (Sleep horizontal, Ran vertical -90deg)
  assert.equal((trackerTbl.cells[1]![1]!.children[0] as ResolvedTextItem).rotate, 0);
  assert.equal((trackerTbl.cells[1]![2]!.children[0] as ResolvedTextItem).rotate, -90);

  // Row 2: Day 1 — Ergogen override on Sleep row "1"
  const sleepDay1 = trackerTbl.cells[2]![1]!;
  assert.equal(sleepDay1.bg_color, "#FDE2D8");
  const sleepText = sleepDay1.children[0] as ResolvedTextItem;
  assert.equal(sleepText.text, "8.5");
  assert.equal(sleepText.x_align, 0.5);
  assert.equal(sleepText.text_color, "#B84A39");
  assert.equal(sleepText.text_style, "bold");

  // Row 3: Day 2 (Saturday) — Sleep keeps explicit column bg_color "#FAFAFA" over weekend shading
  const sleepDay2 = trackerTbl.cells[3]![1]!;
  assert.equal(sleepDay2.bg_color, "#FAFAFA");

  // Compile in real Typst
  const pages = compilePlanToPdf(plan, "ergogen-override");
  assert.equal(pages, 1);
});

test("multi-text cells, child-owned margin, and patterned cell with floating mini_calendar compile cleanly", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-07" },
    pages: [
      {
        repeat: "weekly",
        left: {
          margin: { top: "6mm", bottom: "6mm", inner: "8mm", outer: "5mm" },
          rows: [
            {
              height: "9mm",
              border: { bottom: "thin" },
              texts: [
                { text: "W{{iso_week}}", x_align: 0, y_align: 1, font_size: 9, text_style: "bold" },
                { text: "{{week_range}}", x_align: 1, y_align: 1, font_size: 6, text_color: "muted" },
              ],
            },
            { height: "1fr", table: { fill: "week_days" } },
          ],
        },
        right: {
          pattern: "square",
          border: "thin",
          children: [
            {
              table: {
                fill: "mini_calendar",
                width: "32mm",
                height: "24mm",
                x_align: 1,
                y_align: 0,
                margin: "2mm",
                bg_color: "#FFFFFF",
              },
            },
          ],
        },
      },
    ],
  });

  const plan = buildJournalPlan(cfg);
  const pages = compilePlanToPdf(plan, "floating-mini");
  assert.equal(pages, plan.units.length * 2);
});

test("leap year 2028 includes 29 body rows in February days_of_month table", () => {
  const cfg = resolveConfig({
    calendar: { year: 2028, start_date: "2028-02-01", end_date: "2028-02-29" },
    pages: [
      {
        repeat: "monthly",
        page: {
          table: {
            rows: "days_of_month",
            columns: { Sleep: { width: 2 }, Read: {} },
          },
        },
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const rootTbl = findFirstTable(plan.units[0]!.page!)!;
  const tbl = findFirstTable(rootTbl.cells[0]![0]!)!;
  // 1 header row + 29 day rows = 30 rows
  assert.equal(tbl.cells.length, 30);
});

test("parseIcsEvents + overlapping calendars emit multi-slice pie badges and compile in Typst", () => {
  const icsA = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20270101",
    "DTEND;VALUE=DATE:20270102",
    "SUMMARY:New Year's Day",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const icsB = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20270101",
    "SUMMARY:Team Kickoff",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const cfg = resolveConfig({
    calendar: {
      year: 2027,
      start_date: "2027-01-01",
      end_date: "2027-01-31",
      events: [
        ...parseIcsEvents(icsA, "#FDE2D8"),
        ...parseIcsEvents(icsB, "#DBEAFE"),
      ],
      calendars: [
        { name: "Holidays", bg_color: "#FDE2D8", text_color: "#262626" },
        { name: "Work", bg_color: "#DBEAFE", text_color: "#262626" },
      ],
    },
    pages: [
      {
        name: "Overview",
        page: {
          rows: [
            { height: "1fr", table: { fill: "months", columns: 2 } },
            { height: "5.5mm", border: { top: "thin" }, table: { fill: "calendar_legend" } },
          ],
        },
      },
      {
        repeat: "monthly",
        items: [
          { page: { table: { fill: "month_calendar", half: "full" } } },
          { repeat: "weekly", page: { table: { fill: "week_days" } } },
        ],
      },
    ],
  });

  const plan = buildJournalPlan(cfg);
  const pages = compilePlanToPdf(plan, "ics-overlap-universal");
  assert.ok(pages >= 6);
});

test("pilot-1month.yaml and hobonichi-weeks.yaml presets parse and compile in Typst (single & spread)", () => {
  const pilotRaw = parseYaml(
    readFileSync(path.join(REPO_ROOT, "presets/pilot-1month.yaml"), "utf8"),
  ) as DeepPartial<JournalConfig>;
  const pilotPlan = buildJournalPlan(resolveConfig(pilotRaw));
  const pilotPages = compilePlanToPdf(pilotPlan, "preset-pilot");
  assert.ok(pilotPages >= 10);

  const fullRaw = parseYaml(
    readFileSync(path.join(REPO_ROOT, "presets/hobonichi-weeks.yaml"), "utf8"),
  ) as DeepPartial<JournalConfig>;
  // Test spread mode on 1-month slice of hobonichi-weeks preset (offline, no network .ics fetch)
  const spreadCfg = resolveConfig({
    ...fullRaw,
    calendar: { ...fullRaw.calendar, start_date: "2027-01-01", end_date: "2027-01-31", ics: [] },
    paper: { ...fullRaw.paper, page_mode: "spread" },
  });
  const spreadPlan = buildJournalPlan(spreadCfg);
  const spreadPages = compilePlanToPdf(spreadPlan, "preset-spread");
  assert.equal(spreadPages, spreadPlan.units.length);
});

test("ISO week numbers match standard calendar values", () => {
  assert.deepEqual(isoWeekNumber(parseIsoDate("2027-01-01")), { week: 53, year: 2026 });
  assert.deepEqual(isoWeekNumber(parseIsoDate("2027-01-04")), { week: 1, year: 2027 });
});
