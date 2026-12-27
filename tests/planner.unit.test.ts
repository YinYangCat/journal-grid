import assert from "node:assert/strict";
import test from "node:test";
import { parseIcsEvents } from "../src/ics.js";
import { addDays, daysInMonth, formatIsoDate, isoWeekNumber, parseIsoDate, startOfWeek } from "../src/planner.js";
import { resolveConfig } from "../src/schema.js";

/**
 * Checks that invalid settings fail before the planner builds any pages.
 *
 * Each example isolates one error so the message identifies the offending rule.
 */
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
        pages: [{ page: { rows: "days_of_week" } }],
      }),
    /requires weekly scope/,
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

/**
 * Checks when January switches from the previous ISO year to week 1.
 *
 * The first ISO week contains January 4, so January 1 can still be in week 53.
 */
test("ISO week numbers match standard calendar values", () => {
  assert.deepEqual(isoWeekNumber(parseIsoDate("2027-01-01")), { week: 53, year: 2026 });
  assert.deepEqual(isoWeekNumber(parseIsoDate("2027-01-04")), { week: 1, year: 2027 });
});

/**
 * Checks ordinary years and the century exception to the leap year rule.
 *
 * Century years must be divisible by 400, which includes 2000 but excludes 1900.
 */
for (const [year, days] of [[1900, 28], [2000, 29], [2027, 28], [2028, 29]] as const) {
  test(`February ${year} has ${days} days`, () => {
    assert.equal(daysInMonth(year, 2), days);
  });
}

/** Checks that stepping back from January 1 leaves the original date intact. */
test("date arithmetic crosses New Year without mutating its input", () => {
  const start = parseIsoDate("2028-01-01");
  assert.equal(formatIsoDate(addDays(start, -1)), "2027-12-31");
  assert.equal(formatIsoDate(start), "2028-01-01");
});

/** Checks whether Sunday ends the previous week or starts a new one. */
test("Sunday belongs to different weeks under Monday and Sunday starts", () => {
  const sunday = parseIsoDate("2027-01-03");
  assert.equal(formatIsoDate(startOfWeek(sunday, "monday")), "2026-12-28");
  assert.equal(formatIsoDate(startOfWeek(sunday, "sunday")), "2027-01-03");
});

/** Checks that the Monday of ISO week 1 can fall in late December. */
test("December can fall in the next ISO week year", () => {
  assert.deepEqual(isoWeekNumber(parseIsoDate("2024-12-30")), { week: 1, year: 2025 });
});

/** Checks that horizontal alignment allows both the left and right edges. */
for (const x_align of [0, 1]) {
  test(`alignment accepts endpoint ${x_align}`, () => {
    resolveConfig({ pages: [{ page: { text: "Edge", x_align } }] });
  });
}

/**
 * Wraps calendar fields in a single ICS event block.
 *
 * @param fields The event properties, separated by newlines.
 * @return A complete VEVENT block for the ICS parser.
 */
function event(fields: string) {
  return `BEGIN:VEVENT\r\n${fields}\r\nEND:VEVENT`;
}

/**
 * Checks that a trip ending March 1 includes leap day and stops there.
 *
 * For all-day events, DTEND is the first day outside the event.
 */
test("all-day ICS excludes DTEND across leap day", () => {
  const input = event("DTSTART;VALUE=DATE:20280228\nDTEND;VALUE=DATE:20280301\nSUMMARY:Trip");
  assert.deepEqual(parseIcsEvents(input), [
    { date: "2028-02-28", label: "Trip" },
    { date: "2028-02-29", label: "Trip" },
  ]);
});

/**
 * Checks that the parser rejoins a split word, restores the escaped comma,
 * and keeps the color supplied by the calendar.
 */
test("ICS unfolds and unescapes a title and preserves the calendar color", () => {
  const input = event("DTSTART;TZID=Asia/Bangkok:20270102T080000\nSUMMARY:Tea\\, co\r\n ffee");
  assert.deepEqual(parseIcsEvents(input, "#abcdef"), [
    { date: "2027-01-02", label: "Tea, coffee", color: "#abcdef" },
  ]);
});

/**
 * Checks that each event starts with an empty title and date.
 *
 * Only the first event has both fields required to create a journal entry.
 */
test("incomplete ICS events cannot inherit the preceding title or date", () => {
  const input = [event("DTSTART:20270101T080000Z\nSUMMARY:OK"), event("DTSTART:20270102"), event("SUMMARY:Missing")];
  assert.deepEqual(parseIcsEvents(input.join("\n")), [{ date: "2027-01-01", label: "OK" }]);
});

/** Checks that both limits of the supported calendar year range are inclusive. */
for (const year of [1900, 2100]) {
  test(`calendar accepts boundary year ${year}`, () => {
    assert.equal(resolveConfig({ calendar: { year } }).calendar.year, year);
  });
}

/** Checks that calendar years must be whole numbers from 1900 through 2100. */
for (const year of [1899, 2101, 2027.5]) {
  test(`calendar rejects year ${year}`, () => {
    assert.throws(() => resolveConfig({ calendar: { year } }), /Invalid calendar.year/);
  });
}

/** Checks that supplying a start date also requires an end date. */
test("a partial date range is rejected", () => {
  assert.throws(() => resolveConfig({ calendar: { start_date: "2027-01-01" } }), /Specify both/);
});

/** Checks that a date range cannot run backwards. */
test("the end date cannot precede the start date", () => {
  const calendar = { start_date: "2027-01-02", end_date: "2027-01-01" };
  assert.throws(() => resolveConfig({ calendar }), /must be on or after/);
});
