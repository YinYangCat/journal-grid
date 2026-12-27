import assert from "node:assert/strict";
import test from "node:test";
import {
  createCalendarFunctions,
  type CalendarRuntimeContext,
  type CalendarRuntimeEvent,
} from "../src/cal-fns.js";
import { evaluateExpr, evaluateTemplate, type ExprEnv } from "../src/expr.js";

const MONTH_SHORT_KV: Record<number, string> = {
  1: "Jan",
  2: "Feb",
  3: "Mar",
  4: "Apr",
  5: "May",
  6: "Jun",
  7: "Jul",
  8: "Aug",
  9: "Sep",
  10: "Oct",
  11: "Nov",
  12: "Dec",
};

const DAY_SHORT_KV: Record<number, string> = {
  0: "Sun",
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
};

function makeCtx(overrides: Partial<CalendarRuntimeContext> = {}): CalendarRuntimeContext {
  return {
    week_start: "monday",
    start_date: "2027-01-01",
    end_date: "2027-12-31",
    weekend_days: [0, 6],
    month_short: MONTH_SHORT_KV,
    day_short: DAY_SHORT_KV,
    events: new Map<string, CalendarRuntimeEvent[]>(),
    calendars: [],
    ...overrides,
  };
}

test("days_in_month and is_valid_date handle leap years 1900, 2000, 2026, 2028", () => {
  const fns = createCalendarFunctions(makeCtx());

  // 1900 is divisible by 100 but not 400 -> NOT a leap year
  assert.equal(fns.days_in_month!(1900, 2), 28);
  assert.equal(fns.is_valid_date!(1900, 2, 28), true);
  assert.equal(fns.is_valid_date!(1900, 2, 29), false);

  // 2000 is divisible by 400 -> leap year
  assert.equal(fns.days_in_month!(2000, 2), 29);
  assert.equal(fns.is_valid_date!(2000, 2, 29), true);

  // 2026 -> non-leap year
  assert.equal(fns.days_in_month!(2026, 2), 28);
  assert.equal(fns.is_valid_date!(2026, 2, 29), false);

  // 2028 -> leap year
  assert.equal(fns.days_in_month!(2028, 2), 29);
  assert.equal(fns.is_valid_date!(2028, 2, 29), true);
  assert.equal(fns.is_valid_date!(2028, 2, 30), false);

  // Invalid inputs
  assert.equal(fns.is_valid_date!(2027, 0, 1), false);
  assert.equal(fns.is_valid_date!(2027, 13, 1), false);
  assert.equal(fns.is_valid_date!(2027, 4, 31), false);
  assert.equal(fns.is_valid_date!(2027, 1, 0), false);
  assert.equal(fns.is_valid_date!(2027.5, 1, 1), false);
  assert.equal(fns.is_valid_date!(0, 0, 0), false);
});

test("cal_day_month and cal_day_of_month cover all 366 leap-year days (0..365)", () => {
  const fns = createCalendarFunctions(makeCtx());

  assert.equal(fns.cal_day_month!(0), 1);
  assert.equal(fns.cal_day_of_month!(0), 1);

  assert.equal(fns.cal_day_month!(30), 1);
  assert.equal(fns.cal_day_of_month!(30), 31);

  assert.equal(fns.cal_day_month!(58), 2);
  assert.equal(fns.cal_day_of_month!(58), 28);

  // Feb 29 at index 59
  assert.equal(fns.cal_day_month!(59), 2);
  assert.equal(fns.cal_day_of_month!(59), 29);

  // Mar 1 at index 60
  assert.equal(fns.cal_day_month!(60), 3);
  assert.equal(fns.cal_day_of_month!(60), 1);

  // Dec 31 at index 365
  assert.equal(fns.cal_day_month!(365), 12);
  assert.equal(fns.cal_day_of_month!(365), 31);

  // Every index 0..365 is a valid date in leap year 2028
  for (let i = 0; i < 366; i++) {
    const m = fns.cal_day_month!(i);
    const d = fns.cal_day_of_month!(i);
    assert.equal(fns.is_valid_date!(2028, m, d), true, `index ${i} -> 2028-${String(m)}-${String(d)}`);
  }

  // Out of bounds
  assert.equal(fns.cal_day_month!(-1), 0);
  assert.equal(fns.cal_day_of_month!(366), 0);
});

test("first_weekday_col, weekday, weekday_col, is_weekend, iso_date respect week_start", () => {
  // 2027-01-01 is Friday (UTC dow = 5)
  const monFns = createCalendarFunctions(makeCtx({ week_start: "monday" }));
  assert.equal(monFns.weekday!(2027, 1, 1), 5);
  assert.equal(monFns.weekday!(2027, 2, 29), -1);
  assert.equal(monFns.first_weekday_col!(2027, 1), 4); // Mon=0, Tue=1, Wed=2, Thu=3, Fri=4
  assert.equal(monFns.weekday_col!(0), 1); // Monday
  assert.equal(monFns.weekday_col!(6), 0); // Sunday

  const sunFns = createCalendarFunctions(makeCtx({ week_start: "sunday" }));
  assert.equal(sunFns.first_weekday_col!(2027, 1), 5); // Sun=0..Fri=5
  assert.equal(sunFns.weekday_col!(0), 0); // Sunday
  assert.equal(sunFns.weekday_col!(6), 6); // Saturday

  // is_weekend & iso_date
  assert.equal(monFns.is_weekend!(0), true);
  assert.equal(monFns.is_weekend!(6), true);
  assert.equal(monFns.is_weekend!(3), false);
  assert.equal(monFns.iso_date!(2027, 1, 5), "2027-01-05");
  assert.equal(monFns.iso_date!(2027, 2, 29), "");
});

test("range months, weeks_in_month, week metadata, and is_day_in_week", () => {
  const fns = createCalendarFunctions(
    makeCtx({
      week_start: "monday",
      start_date: "2027-01-01",
      end_date: "2027-12-31",
    }),
  );

  assert.equal(fns.months_in_range!(), 12);
  assert.equal(fns.range_month_year!(0), 2027);
  assert.equal(fns.range_month_num!(0), 1);
  assert.equal(fns.range_month_year!(11), 2027);
  assert.equal(fns.range_month_num!(11), 12);
  assert.equal(fns.date_range_label!(), "Jan 1, 2027 – Dec 31, 2027");

  // 2027-01-01 is Friday.
  // Week 0 of Jan 2027: Mon 2026-12-28 .. Sun 2027-01-03 (first in-range day is 2027-01-01 -> Jan 2027)
  // Week 1 of Jan 2027: Mon 2027-01-04 .. Sun 2027-01-10
  // Week 2: Jan 11..17, Week 3: Jan 18..24, Week 4: Jan 25..31 -> 5 weeks in Jan 2027
  assert.equal(fns.weeks_in_month!(2027, 1), 5);
  assert.equal(fns.week_start_iso!(2027, 1, 0), "2026-12-28");
  assert.equal(fns.week_day_year!(2027, 1, 0, 0), 2026);
  assert.equal(fns.week_day_month!(2027, 1, 0, 0), 12);
  assert.equal(fns.week_day_num!(2027, 1, 0, 0), 28);
  assert.equal(fns.week_day_year!(2027, 1, 0, 4), 2027);
  assert.equal(fns.week_day_month!(2027, 1, 0, 4), 1);
  assert.equal(fns.week_day_num!(2027, 1, 0, 4), 1);
  assert.equal(fns.week_range_label!(2027, 1, 0), "Dec 28 – Jan 3");
  assert.equal(fns.week_num!(2027, 1, 0), 1);
  assert.equal(fns.iso_week!(2027, 1, 0), 53);

  assert.equal(fns.week_start_iso!(2027, 1, 1), "2027-01-04");
  assert.equal(fns.week_range_label!(2027, 1, 1), "Jan 4 – 10");
  assert.equal(fns.week_num!(2027, 1, 1), 2);
  assert.equal(fns.iso_week!(2027, 1, 1), 1);

  // is_day_in_week
  assert.equal(fns.is_day_in_week!(2027, 1, 4, 2027, 1, 1), true);
  assert.equal(fns.is_day_in_week!(2027, 1, 10, 2027, 1, 1), true);
  assert.equal(fns.is_day_in_week!(2027, 1, 11, 2027, 1, 1), false);
  assert.equal(fns.is_day_in_week!(2027, 1, 4, 0, 0, -1), false);

  // Total weeks across all months equals weeks_in_range()
  let sumWeeks = 0;
  for (let m = 1; m <= 12; m++) {
    sumWeeks += Number(fns.weeks_in_month!(2027, m));
  }
  assert.equal(sumWeeks, fns.weeks_in_range!());
});

test("multi-year range resets week_num on Jan 1", () => {
  const fns = createCalendarFunctions(
    makeCtx({
      week_start: "monday",
      start_date: "2027-12-01",
      end_date: "2028-01-31",
    }),
  );

  assert.equal(fns.months_in_range!(), 2);
  assert.equal(fns.range_month_year!(0), 2027);
  assert.equal(fns.range_month_num!(0), 12);
  assert.equal(fns.range_month_year!(1), 2028);
  assert.equal(fns.range_month_num!(1), 1);

  // First week assigned to Jan 2028 starts Mon 2028-01-03 (since 2027-12-27..2028-01-02 has anchor 2027-12-27 in Dec 2027)
  assert.equal(fns.week_num!(2028, 1, 0), 2);
});

test("events_text, has_events, badge_colors, and calendar legend queries", () => {
  const events = new Map<string, CalendarRuntimeEvent[]>([
    [
      "2027-01-01",
      [
        { label: "New Year", bg_color: "#FFE0B2", text_color: null },
        { label: "Holiday", bg_color: "#FFE0B2", text_color: null }, // duplicate color
        { label: "Family", bg_color: null, text_color: null }, // default badge bg
        { label: "Trip", bg_color: "#C8E6C9", text_color: null },
        { label: "Work", bg_color: "#BBDEFB", text_color: null },
        { label: "Extra", bg_color: "#E1BEE7", text_color: null }, // 5th unique -> capped at 4
      ],
    ],
  ]);

  const fns = createCalendarFunctions(
    makeCtx({
      events,
      calendars: [
        { name: "Holidays", bg_color: "#FFE0B2" },
        { name: "Work", bg_color: "#BBDEFB" },
      ],
    }),
  );

  assert.equal(fns.has_events!(2027, 1, 1), true);
  assert.equal(fns.has_events!(2027, 1, 2), false);
  assert.equal(fns.has_events!(2027, 2, 29), false);

  assert.equal(
    fns.events_text!(2027, 1, 1),
    "New Year · Holiday · Family · Trip · Work · Extra",
  );
  assert.equal(fns.events_text!(2027, 1, 2), "");

  assert.deepEqual(fns.badge_colors!(2027, 1, 1), [
    "#FFE0B2",
    "#FDE2D8",
    "#C8E6C9",
    "#BBDEFB",
  ]);
  assert.deepEqual(fns.badge_colors!(2027, 1, 2), []);

  assert.equal(fns.calendars_count!(), 2);
  assert.equal(fns.calendar_name!(0), "Holidays");
  assert.equal(fns.calendar_color!(0), "#FFE0B2");
  assert.equal(fns.calendar_name!(1), "Work");
  assert.equal(fns.calendar_color!(1), "#BBDEFB");
  assert.equal(fns.calendar_name!(9), "");
  assert.equal(fns.calendar_color!(9), "");
});

test("cal-fns integrate cleanly with evaluateExpr and evaluateTemplate", () => {
  const fns = createCalendarFunctions(makeCtx());
  const env: ExprEnv = {
    vars: {
      year: 2027,
      month: 1,
      r: 0,
      c: 4,
      calendar: {
        day_short: DAY_SHORT_KV,
        month_short: MONTH_SHORT_KV,
      },
    },
    fns,
  };

  // Classic std.month_matrix cell day calculation: r * 7 + c - first_weekday_col(year, month) + 1
  assert.equal(
    evaluateExpr("r * 7 + c - first_weekday_col(year, month) + 1", env),
    1,
  );
  assert.equal(
    evaluateTemplate("{{ slice(calendar.day_short[weekday_col(c)], 0, 2) }}", env),
    "Fr",
  );
  assert.equal(
    evaluateTemplate("{{ calendar.month_short[month] }} {{ year }}", env),
    "Jan 2027",
  );
});
