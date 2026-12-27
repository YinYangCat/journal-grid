import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { parseIcsEvents } from "../src/ics.js";
import { imposeJournalPlan } from "../src/impose.js";
import {
  buildJournalPlan,
  type ResolvedCell,
  type ResolvedTable,
  type ResolvedTextItem,
} from "../src/planner.js";
import { type DeepPartial, type JournalConfig, resolveConfig } from "../src/schema.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * Compiles a journal with Typst and reads the resulting PDF metadata.
 *
 * For print layouts, also checks the physical sheet dimensions. Temporary
 * files are removed even if compilation or a size check fails.
 *
 * @param plan The journal pages and optional print layout to render.
 * @param tag The filename stem for the temporary plan and PDF.
 * @return The number of pages in the PDF, counting each printed side once.
 */
function compilePlanToPdf(plan: ReturnType<typeof buildJournalPlan>, tag: string): number {
  const out = path.join(REPO_ROOT, "out");
  mkdirSync(out, { recursive: true });
  const dir = mkdtempSync(path.join(out, "pdf-test-"));
  const planPath = path.join(dir, `${tag}.plan.json`);
  const pdfPath = path.join(dir, `${tag}.pdf`);
  const relPlan = "/" + path.relative(REPO_ROOT, planPath).split(path.sep).join("/");

  try {
    writeFileSync(planPath, JSON.stringify(plan), "utf8");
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
    if (plan.imposition) {
      const size = /Page size:\s+([\d.]+) x ([\d.]+) pts/.exec(info);
      assert.ok(size, info);
      const { sheet_width_mm, sheet_height_mm } = plan.imposition;
      assert.ok(Math.abs(Number(size[1]) * 25.4 / 72 - sheet_width_mm) < 0.01, info);
      assert.ok(Math.abs(Number(size[2]) * 25.4 / 72 - sheet_height_mm) < 0.01, info);
    }
    return Number(match[1]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Finds the first table directly inside a cell.
 *
 * @param cell The resolved cell to search.
 * @return The first child table, or null if the cell has none.
 */
function findFirstTable(cell: ResolvedCell): ResolvedTable | null {
  for (const ch of cell.children) {
    if (ch.kind === "table") return ch;
  }
  return null;
}

/**
 * Checks how a tracker cell combines inherited styles and local overrides.
 *
 * The first sleep entry has a custom background. The next entry should
 * still use the default background.
 */
test("top-down inheritance and Ergogen column -> row single-cell overrides work cleanly", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    pages: [
      {
        repeat: "monthly",
        page: {
          table: {
            rows: {
              group_header: {
                height: "5mm",
                x_align: 0.5,
                y_align: 0.2,
                font_size: 5.5,
                text_style: "bold",
                border: { bottom: "thick" },
              },
              col_header: {
                height: "17mm",
                x_align: 0.5,
                y_align: 0.9,
                font_size: 5.4,
                rotate: -90,
                border: { bottom: "thin" },
              },
              days_of_month: {},
            },
            text_color: "#222222",
            columns: {
              day: {
                width: "11mm",
                text: "{{day}} {{weekday}}",
                font_size: 5.6,
                text_style: "bold",
                border: { left: "none" },
                rows: {
                  group_header: { border: { bottom: "none" } },
                  col_header: { text: "DAY", rotate: 0, x_align: 0, text_color: "muted" },
                },
              },
              good_habits: {
                border: { right: "thick" },
                rows: { group_header: { text: "GOOD HABITS" } },
                columns: {
                  sleep: {
                    width: 2,
                    bg_color: "#FAFAFA",
                    rows: {
                      col_header: { text: "Sleep", rotate: 0 },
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
                  ran: {
                    rows: { col_header: { text: "Ran" } },
                  },
                },
              },
              bad_habits: {
                rows: { group_header: { text: "BAD HABITS" } },
                columns: {
                  scroll: {
                    rows: { col_header: { text: "Scroll" } },
                  },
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

  // Row 0: group_header ("GOOD HABITS" auto-spans 2 cols with y_align: 0.2!)
  assert.equal(trackerTbl.cells[0]![1]!.col_span, 2);
  const ghText = trackerTbl.cells[0]![1]!.children[0] as ResolvedTextItem;
  assert.equal(ghText.text, "GOOD HABITS");
  assert.equal(ghText.y_align, 0.2);
  assert.equal(trackerTbl.cells[0]![1]!.border.right.style, "solid");
  assert.equal(trackerTbl.cells[0]![1]!.border.right.weight_pt, 0.9);

  // Row 1: col_header (Sleep horizontal rotate=0, Ran inherits rotate=-90 from col_header row)
  assert.equal((trackerTbl.cells[1]![1]!.children[0] as ResolvedTextItem).rotate, 0);
  assert.equal((trackerTbl.cells[1]![2]!.children[0] as ResolvedTextItem).rotate, -90);

  // Row 2: Day 1 — day column auto-filled (with zero leaked margin!) + Ergogen override on sleep row "1"
  const day1Text = trackerTbl.cells[2]![0]!.children[0] as ResolvedTextItem;
  assert.equal(day1Text.text, "1 Fri");
  assert.equal(day1Text.margin.top, 0);
  const sleepDay1 = trackerTbl.cells[2]![1]!;
  assert.equal(sleepDay1.bg_color, "#FDE2D8");
  const sleepText = sleepDay1.children[0] as ResolvedTextItem;
  assert.equal(sleepText.text, "8.5");
  assert.equal(sleepText.x_align, 0.5);
  assert.equal(sleepText.text_color, "#B84A39");
  assert.equal(sleepText.font_weight, "bold");
  assert.equal(sleepText.font_style, "normal");

  // Row 3: Day 2 (Saturday) — sleep keeps explicit column bg_color "#FAFAFA" over weekend shading
  const sleepDay2 = trackerTbl.cells[3]![1]!;
  assert.equal(sleepDay2.bg_color, "#FAFAFA");

  // Compile in real Typst
  const pages = compilePlanToPdf(plan, "ergogen-override");
  assert.equal(pages, 1);
});

/**
 * Checks that text, margins, patterns and a floating calendar compile
 * together and produce two PDF pages per journal unit.
 */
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
            {
              height: "1fr",
              table: {
                rows: "days_of_week",
                columns: {
                  date: {
                    width: "11.5mm",
                    border: { left: "none", right: "thin", bottom: "thin" },
                    texts: [
                      { text: "{{day}}", badge: true, x_align: 0, y_align: 0, font_size: 9.5, text_style: "bold" },
                      { text: "{{weekday_upper}}", x_align: 0, y_align: 0.55, font_size: 5.5 },
                    ],
                  },
                  notes: {
                    width: "1fr",
                    border: { left: "none", bottom: "thin" },
                    children: [
                      { table: { rows: [{ border: { bottom: "dotted" } }, {}] } },
                      { text: "{{events}}", x_align: 1, y_align: 0, font_size: 5 },
                    ],
                  },
                },
              },
            },
          ],
        },
        right: {
          pattern: "square",
          border: "thin",
          children: [
            {
              table: {
                width: "32mm",
                height: "24mm",
                x_align: 1,
                y_align: 0,
                margin: "2mm",
                bg_color: "#FFFFFF",
                rows: [
                  {
                    height: "3.2mm",
                    border: { bottom: "thin" },
                    text: "{{month_short}} {{year}}",
                    link_to: "month",
                    x_align: 0,
                    y_align: 0.5,
                    font_size: 5.8,
                    text_style: "bold",
                  },
                  { height: "2.5mm", table: { fill: "weekdays", chars: 2, font_size: 4.3 } },
                  {
                    height: "1fr",
                    table: {
                      fill: "month_matrix",
                      day_cell: {
                        highlight_week: true,
                        texts: [{ text: "{{day}}", badge: true, x_align: 0.5, y_align: 0.5, font_size: 4.9 }],
                      },
                    },
                  },
                ],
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

/** Checks that the planner creates a table row for February 29 in 2028. */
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
  // Pure rows: days_of_month emits exactly 29 rows in Feb 2028 (zero auto-generated headers!)
  assert.equal(tbl.cells.length, 29);
});

/**
 * Checks that overlapping calendar events compile into a multi-page PDF.
 *
 * The page count checks compilation only. Badge colors and slice counts
 * are outside this assertion.
 */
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
          { page: { table: { fill: "month_matrix", slice: ":, :" } } },
          {
            repeat: "weekly",
            page: {
              table: {
                rows: "days_of_week",
                columns: {
                  date: {
                    width: "11.5mm",
                    texts: [
                      { text: "{{day}}", badge: true, x_align: 0, y_align: 0, font_size: 9.5, text_style: "bold" },
                      { text: "{{weekday_upper}}", x_align: 0, y_align: 0.55, font_size: 5.5 },
                    ],
                  },
                  notes: {
                    width: "1fr",
                    texts: [{ text: "{{events}}", x_align: 1, y_align: 0, font_size: 5 }],
                  },
                },
              },
            },
          },
        ],
      },
    ],
  });

  const plan = buildJournalPlan(cfg);
  const pages = compilePlanToPdf(plan, "ics-overlap-universal");
  assert.ok(pages >= 6);
});

/**
 * Checks that the bundled weekly preset compiles in both page modes.
 *
 * In spread mode, each journal unit should occupy one PDF page.
 */
test("weekly-slim.yaml preset parses and compiles in Typst (single & spread)", () => {
  const fullRaw = parseYaml(
    readFileSync(path.join(REPO_ROOT, "presets/weekly-slim.yaml"), "utf8"),
    { merge: true },
  ) as DeepPartial<JournalConfig>;
  // Test single & spread mode on 1-month slice of weekly-slim preset (offline, no network .ics fetch)
  const singleCfg = resolveConfig({
    ...fullRaw,
    calendar: { ...fullRaw.calendar, start_date: "2027-01-01", end_date: "2027-01-31", ics: [] },
    paper: { ...fullRaw.paper, page_mode: "single" },
  });
  const singlePlan = buildJournalPlan(singleCfg);
  const singlePages = compilePlanToPdf(singlePlan, "preset-single");
  assert.ok(singlePages >= 14);

  const spreadCfg = resolveConfig({
    ...fullRaw,
    calendar: { ...fullRaw.calendar, start_date: "2027-01-01", end_date: "2027-01-31", ics: [] },
    paper: { ...fullRaw.paper, page_mode: "spread" },
  });
  const spreadPlan = buildJournalPlan(spreadCfg);
  const spreadPages = compilePlanToPdf(spreadPlan, "preset-spread");
  assert.equal(spreadPages, spreadPlan.units.length);
});

/** Checks that a page with aligned squares and circles fits on one PDF page. */
test("square and circle shape objects render inside cells with [0,1] alignment and compile in Typst", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-01" },
    pages: [
      {
        name: "Shapes",
        page: {
          rows: [
            {
              height: "34mm",
              table: {
                rows: 4,
                columns: 1,
                border: { bottom: "thin" },
                shape: {
                  kind: "square",
                  size: "2.5mm",
                  radius: "0.5pt",
                  stroke: "rule_line",
                  x_align: 0,
                  y_align: 0.5,
                },
              },
            },
            {
              height: "20mm",
              shapes: [
                { kind: "circle", size: "4mm", fill: "#FDE2D8", stroke: "none", x_align: 0.5, y_align: 0.5 },
              ],
            },
          ],
        },
      },
    ],
  });

  const plan = buildJournalPlan(cfg);
  const pages = compilePlanToPdf(plan, "shapes");
  assert.equal(pages, 1);
});

/**
 * Checks that Typst can combine custom borders with independent font
 * weight and style settings on one page.
 */
test("border style+weight+color and decoupled font_weight+font_style compile cleanly in Typst", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-01" },
    pages: [
      {
        name: "Styled",
        page: {
          rows: [
            {
              height: "20mm",
              border: {
                bottom: { style: "dashed", weight: "1pt", color: "accent" },
              },
              texts: [
                {
                  text: "Semibold Italic",
                  font_weight: "semibold",
                  font_style: "italic",
                  font_size: 9,
                  x_align: 0,
                  y_align: 0.5,
                },
                {
                  text: "Light 300",
                  font_weight: 300,
                  font_style: "normal",
                  font_size: 8,
                  x_align: 1,
                  y_align: 0.5,
                },
              ],
            },
            { height: "1fr", pattern: "square", border: "thin" },
          ],
        },
      },
    ],
  });

  const plan = buildJournalPlan(cfg);
  const pages = compilePlanToPdf(plan, "border-font-weight");
  assert.equal(pages, 1);
});

/**
 * Checks that journal week numbers restart with the week containing January 1.
 *
 * January 3, 2028 starts the second journal week even though it is the
 * first Monday of the year.
 */
test("week_num starts at 01 for Jan 1 and resets cleanly each calendar year in multi-year journals", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2028-01-10" },
    pages: [
      {
        repeat: "weekly",
        name: "W{{week_num}} (M{{week_of_month}})",
        page: { text: "W{{week_num}}" },
      },
    ],
  });
  const plan = buildJournalPlan(cfg);
  // First week of 2027 (Dec 28, 2026 - Jan 3, 2027) is W01, not W53!
  assert.equal(plan.units[0]!.bookmark, "W01 (M1)");
  assert.equal(plan.units[1]!.bookmark, "W02 (M2)");
  // First week containing Jan 1, 2028 resets cleanly to W01!
  const jan2028 = plan.units.find((u) => u.anchor === "w-2027-12-27" || u.anchor === "w-2028-01-03");
  assert.ok(jan2028);
  const w2028 = plan.units.find((u) => u.anchor === "w-2028-01-03");
  assert.equal(w2028?.bookmark, "W02 (M1)");
});

/**
 * Checks that two views of the same YAML calendar keep their own slices.
 *
 * The left page shows six workweeks. The right shows three full weeks.
 */
test("month_matrix supports NumPy 2D slicing (':, 0:4', ':, 0:5', [0, 3, 0, 7]) and reusable YAML anchors", () => {
  const yamlSrc = `
calendar:
  year: 2027
  start_date: "2027-01-01"
  end_date: "2027-01-31"
components:
  base_cal: &base_cal
    fill: month_matrix
pages:
  - repeat: monthly
    left:
      table:
        <<: *base_cal
        slice: ":, 0:5"
    right:
      table:
        <<: *base_cal
        slice: [0, 3, 0, 7]
`;
  const parsed = parseYaml(yamlSrc, { merge: true }) as DeepPartial<JournalConfig>;
  const plan = buildJournalPlan(resolveConfig(parsed));
  const leftRoot = findFirstTable(plan.units[0]!.left!)!;
  const leftMat = findFirstTable(leftRoot.cells[0]![0]!)!;
  assert.equal(leftMat.col_tracks.length, 5); // Mon..Fri work week
  assert.equal(leftMat.row_tracks.length, 6); // Pure 6 week rows (no baked-in headers!)

  const rightRoot = findFirstTable(plan.units[0]!.right!)!;
  const rightMat = findFirstTable(rightRoot.cells[0]![0]!)!;
  assert.equal(rightMat.col_tracks.length, 7);
  assert.equal(rightMat.row_tracks.length, 3); // 3 sliced week rows

  const pages = compilePlanToPdf(plan, "month-matrix-slice");
  assert.equal(pages, 2);
});

/**
 * Checks the page pairs needed to fold four sheets into a 16-page booklet.
 *
 * Each sheet has two printable sides, so the PDF must contain eight pages.
 */
test("imposeJournalPlan produces exact 16-page sewn signature order on A4 Portrait and compiles in Typst", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-31" },
    paper: { preset: "slim-tall", page_mode: "single" },
    pages: Array.from({ length: 16 }, (_, i) => ({
      name: `Page ${i + 1}`,
      page: { text: `P${i + 1}`, x_align: 0.5, y_align: 0.5 },
    })),
  });
  const plan = buildJournalPlan(cfg);
  const imposed = imposeJournalPlan(plan, {
    mode: "signatures",
    sheet: "a4",
    sheets_per_signature: 4,
    crop_marks: true,
  });

  const imp = imposed.imposition!;
  assert.equal(imp.sheet_width_mm, 210);
  assert.equal(imp.sheet_height_mm, 297);
  assert.equal(imp.orientation, "portrait");
  assert.equal(imp.duplex_flip, "long-edge");
  assert.equal(imp.signature_count, 1);
  assert.equal(imp.sheets.length, 8); // 4 physical sheets × 2 sides

  const pairs = imp.sheets.map((s) => s.slots.map((sl) => sl.page_num));
  assert.deepEqual(pairs, [
    [16, 1],
    [2, 15],
    [14, 3],
    [4, 13],
    [12, 5],
    [6, 11],
    [10, 7],
    [8, 9],
  ]);

  // Front is flush top-left (x=0, y=0); Back mirrors X to sheetW - folioW (22mm) for exact duplex registration!
  assert.equal(imp.sheets[0]!.slots[0]!.x_mm, 0);
  assert.equal(imp.sheets[0]!.slots[0]!.y_mm, 0);
  assert.equal(imp.sheets[1]!.slots[0]!.x_mm, 210 - 188);
  assert.equal(imp.sheets[1]!.slots[0]!.y_mm, 0);

  const pdfPages = compilePlanToPdf(imposed, "impose-signatures-a4");
  assert.equal(pdfPages, 8);
});

/**
 * Checks that spreads start on facing pages and loose leaves line up
 * after duplex printing.
 *
 * Mirroring the back positions puts page 2 behind page 1 and page 4
 * behind page 3.
 */
test("imposeJournalPlan aligns spreads on even/odd facing pages and supports loose-leaf duplex mirroring", () => {
  const cfg = resolveConfig({
    calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-07" },
    paper: { preset: "a5", page_mode: "single" },
    pages: [
      { name: "Cover", page: { text: "Cover" } },
      { name: "Overview", page: { text: "Overview" } },
      { name: "Spread 1", left: { text: "Left" }, right: { text: "Right" } },
    ],
  });
  const plan = buildJournalPlan(cfg);

  // A5 booklet auto-selects A4 Landscape (297x210mm, short-edge flip) and inserts 1 blank before Spread 1
  const sig = imposeJournalPlan(plan, {
    mode: "signatures",
    sheet: "a4",
    sheets_per_signature: 4,
    crop_marks: true,
  });
  assert.equal(sig.imposition!.orientation, "landscape");
  assert.equal(sig.imposition!.duplex_flip, "short-edge");
  // Cover(1), Overview(2), Blank(0), Spread Left(4), Spread Right(5) -> 5 logical pages
  assert.equal(sig.imposition!.total_logical_pages, 5);

  // Loose-leaf on slim-tall A4 mirrors back columns so front/back align when cut
  const slimPlan = buildJournalPlan(
    resolveConfig({
      calendar: { year: 2027, start_date: "2027-01-01", end_date: "2027-01-07" },
      paper: { preset: "slim-tall", page_mode: "single" },
      pages: [1, 2, 3, 4].map((n) => ({ page: { text: `P${n}` } })),
    }),
  );
  const loose = imposeJournalPlan(slimPlan, {
    mode: "loose-leaf",
    sheet: "a4",
    sheets_per_signature: 4,
    crop_marks: true,
  });
  assert.equal(loose.imposition!.sheets.length, 2);
  // With gap=0, 3x 94mm pages (282mm) fit on A4 Landscape (297x210mm) = 6 pages per sheet!
  // Front: [P1 at x=0, P3 at x=94]; Back (mirrored on 297mm): [P2 at x=297-94=203, P4 at x=297-188=109]
  const frontSlots = loose.imposition!.sheets[0]!.slots;
  const backSlots = loose.imposition!.sheets[1]!.slots;
  assert.equal(loose.imposition!.sheet_width_mm, 297);
  assert.equal(frontSlots[0]!.page_num, 1);
  assert.equal(frontSlots[0]!.x_mm, 0);
  assert.equal(frontSlots[1]!.page_num, 3);
  assert.equal(frontSlots[1]!.x_mm, 94);
  assert.equal(backSlots[0]!.page_num, 2);
  assert.equal(backSlots[0]!.x_mm, 297 - 94); // P2 aligns directly behind P1 when flipped!
  assert.equal(backSlots[1]!.page_num, 4);
  assert.equal(backSlots[1]!.x_mm, 297 - 188); // P4 aligns directly behind P3 when flipped!

  const pdfPages = compilePlanToPdf(loose, "impose-loose-a4");
  assert.equal(pdfPages, 2);
});
