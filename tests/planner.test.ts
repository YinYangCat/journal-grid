import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseIcsEvents } from "../src/ics.js";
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

test("table supports explicit borders, bg_color, recursive columns, and row objects", () => {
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
                border: { right: "thick" },
                columns: [
                  { name: "Body", columns: [{ name: "Sleep", width: 2 }, "Run"] },
                  "Read",
                ],
              },
              { name: "", width: 0.4, bg_color: "#EAE7E0" },
              { name: "Bad Habits", bg_color: "#FCF7F6", columns: ["Late Night", "Scroll"] },
            ],
          },
        ],
        right: [
          { block: "header", title: "Summary Table" },
          {
            block: "table",
            rows: [
              "Housing",
              "Food",
              { name: "Total", border: { top: "thick" }, bg_color: "#F2F0EB" },
            ],
            size: "40mm",
            columns: [
              { name: "Budget", width: 1 },
              { name: "Actual", width: 1 },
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
  assert.equal(leftTable.columns[2]!.border_right, "thick");
  assert.equal(leftTable.columns[3]!.border_left, "thin"); // no automatic thick splitter!
  assert.equal(leftTable.columns[3]!.bg_color, "#EAE7E0");
  assert.equal(leftTable.columns[4]!.bg_color, "#FCF7F6");

  const rightTable = findNodes(plan.units[0]!.right, "table")[0];
  assert.ok(rightTable && rightTable.kind === "table");
  assert.equal(rightTable.rows[2]!.border_top, "thick");
  assert.equal(rightTable.rows[2]!.bg_color, "#F2F0EB");

  const pages = compilePlanWithTypst("table-explicit-borders-and-bg", plan);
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
          { block: "yearly_overview", columns: 2, size: "1fr" },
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

test("parseIcsEvents parses single-day, multi-day all-day, and folded .ics events and compiles in Typst", () => {
  const sampleIcs = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20270101",
    "DTEND;VALUE=DATE:20270102",
    "SUMMARY:New Year's ",
    " Day",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "DTSTART;VALUE=DATE:20270413",
    "DTEND;VALUE=DATE:20270416",
    "SUMMARY:Songkran Festival",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const events = parseIcsEvents(sampleIcs);
  assert.equal(events.length, 4);
  assert.deepEqual(
    events.map((e) => [e.date, e.label]),
    [
      ["2027-01-01", "New Year's Day"],
      ["2027-04-13", "Songkran Festival"],
      ["2027-04-14", "Songkran Festival"],
      ["2027-04-15", "Songkran Festival"],
    ],
  );

  const cfg = resolveConfig({
    calendar: {
      year: 2027,
      start_date: "2027-01-01",
      end_date: "2027-01-31",
      events,
    },
  });
  const plan = buildJournalPlan(cfg);

  // Verify Jan 1 is flagged as holiday in yearly_grid and week_days
  const yearly = plan.units.flatMap((u) => findNodes(u.page, "yearly_overview"))[0];
  assert.ok(yearly && yearly.kind === "yearly_overview");
  const jan1Cell = yearly.months[0]!.weeks.flat().find((c) => c.iso === "2027-01-01");
  assert.equal(jan1Cell?.is_holiday, true);

  const weekDays = plan.units.flatMap((u) => findNodes(u.left, "week_days"))[0];
  assert.ok(weekDays && weekDays.kind === "week_days");
  const jan1Day = weekDays.days.find((d) => d.iso === "2027-01-01");
  assert.equal(jan1Day?.is_holiday, true);
  assert.equal(jan1Day?.events[0]?.label, "New Year's Day");

  const pages = compilePlanWithTypst("ics-holidays", plan);
  assert.ok(pages > 0);
});

test("overlapping calendars produce multi-slice pie badges, legend, and reject reserved text colors", () => {
  const cfg = resolveConfig({
    calendar: {
      year: 2027,
      start_date: "2027-01-01",
      end_date: "2027-04-30",
      calendars: [
        { name: "Thai Holidays", bg_color: "#FDE2D8", text_color: "#262626" },
        { name: "Birthdays", bg_color: "#DBEAFE", text_color: "#262626" },
        { name: "University", bg_color: "#DCFCE7", text_color: "#262626" },
      ],
      events: [
        { date: "2027-04-13", label: "Songkran", bg_color: "#FDE2D8" },
        { date: "2027-04-13", label: "Mom's Birthday", bg_color: "#DBEAFE" },
        { date: "2027-04-13", label: "Finals Week", bg_color: "#DCFCE7" },
        { date: "2027-04-14", label: "Songkran", bg_color: "#FDE2D8" },
        { date: "2027-04-14", label: "Exam", bg_color: "#DCFCE7" },
      ],
    },
    pages: [
      {
        name: "Overview",
        page: [
          { block: "header", title: "2027 Overview" },
          { block: "yearly_overview", columns: 2, size: "1fr" },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const yearly = findNodes(plan.units[0]!.page, "yearly_overview")[0];
  assert.ok(yearly && yearly.kind === "yearly_overview");
  assert.equal(yearly.legend.length, 3);

  const apr13 = yearly.months[3]!.weeks.flat().find((c) => c.iso === "2027-04-13");
  assert.equal(apr13?.badges.length, 3);
  const apr14 = yearly.months[3]!.weeks.flat().find((c) => c.iso === "2027-04-14");
  assert.equal(apr14?.badges.length, 2);

  // Reserved Sunday/Saturday/ink colors rejected as badge bg_color
  assert.throws(
    () =>
      resolveConfig({
        calendar: {
          year: 2027,
          events: [{ date: "2027-01-01", label: "Test", bg_color: "#B84A39" }],
        },
      }),
    /reserved day font color/,
  );

  const pages = compilePlanWithTypst("pie-overlap-badges", plan);
  assert.equal(pages, 1);
});

test("table supports numeric columns (e.g. rows: 8, columns: 3) for blank grids", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-07" },
    pages: [
      {
        name: "Blank Table",
        page: [{ block: "table", rows: 8, columns: 3, size: "1fr" }],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const tbl = findNodes(plan.units[0]!.page, "table")[0];
  assert.ok(tbl && tbl.kind === "table");
  assert.equal(tbl.rows.length, 8);
  assert.equal(tbl.columns.length, 3);
  const pages = compilePlanWithTypst("table-numeric-cols", plan);
  assert.equal(pages, 1);
});

test("calendar.ics validates http(s) URLs and rejects reserved bg_color", () => {
  const cfg = resolveConfig({
    calendar: {
      year: 2027,
      ics: [
        {
          name: "Thai Holidays",
          url: "https://calendar.google.com/calendar/ical/en.th%23holiday%40group.v.calendar.google.com/public/basic.ics",
          bg_color: "#FDE2D8",
        },
      ],
    },
  });
  assert.equal(cfg.calendar.ics.length, 1);
  assert.equal(cfg.calendar.ics[0]!.name, "Thai Holidays");

  assert.throws(
    () =>
      resolveConfig({
        calendar: { year: 2027, ics: [{ name: "Bad", url: "file:///etc/passwd", bg_color: "#FDE2D8" }] },
      }),
    /http\(s\) URL/,
  );

  assert.throws(
    () =>
      resolveConfig({
        calendar: {
          year: 2027,
          ics: [{ name: "Bad Color", url: "https://example.com/a.ics", bg_color: "#B84A39" }],
        },
      }),
    /reserved day font color/,
  );
});

test("table columns and rows support text_align, text_color, and text_style with inheritance", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-07" },
    pages: [
      {
        name: "Styled Table",
        page: [
          {
            block: "table",
            rows: [
              "Normal",
              { name: "Highlight", text_align: "right", text_color: "#B84A39", text_style: "bold_italic" },
            ],
            columns: [
              {
                name: "Group",
                text_color: "#16A34A",
                text_style: "italic",
                columns: ["Child A", { name: "Child B", text_align: "left", text_style: "bold" }],
              },
            ],
            size: "1fr",
          },
        ],
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  const tbl = findNodes(plan.units[0]!.page, "table")[0];
  assert.ok(tbl && tbl.kind === "table");
  assert.equal(tbl.columns[0]!.text_color, "#16A34A");
  assert.equal(tbl.columns[0]!.text_style, "italic");
  assert.equal(tbl.columns[1]!.text_align, "left");
  assert.equal(tbl.columns[1]!.text_style, "bold");
  assert.equal(tbl.rows[1]!.text_align, "right");
  assert.equal(tbl.rows[1]!.text_color, "#B84A39");
  assert.equal(tbl.rows[1]!.text_style, "bold_italic");

  const pages = compilePlanWithTypst("table-text-formatting", plan);
  assert.equal(pages, 1);
});

test("ISO week numbers match standard calendar values", () => {
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 1))), { week: 53, year: 2026 });
  assert.deepEqual(getIsoWeek(new Date(Date.UTC(2027, 0, 4))), { week: 1, year: 2027 });
});
