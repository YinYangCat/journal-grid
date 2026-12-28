import assert from "node:assert/strict";
import test from "node:test";
import { MAX_ICS_BYTES, fetchGoogleCalendar, googleCalendarIcsUrl } from "../src/ics-proxy.js";

const HOLIDAYS =
  "https://calendar.google.com/calendar/ical/en.th%23holiday%40group.v.calendar.google.com/public/basic.ics";
const SECRET = "https://calendar.google.com/calendar/ical/me%40example.com/private-0a1b2c/basic.ics";
const ICS = "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n";

/** Stands in for Google by returning one fixed response. */
const reply = (body: string, init?: ResponseInit) => async () => new Response(body, init);

test("googleCalendarIcsUrl accepts public and secret Google Calendar links", () => {
  assert.equal(googleCalendarIcsUrl(HOLIDAYS), HOLIDAYS);
  assert.equal(googleCalendarIcsUrl(` ${SECRET}?x=1#y `), SECRET);
});

test("googleCalendarIcsUrl rejects every other link", () => {
  for (const url of [
    "",
    "not a url",
    HOLIDAYS.replace("https:", "http:"),
    HOLIDAYS.replace("calendar.google.com/calendar", "calendar.google.com:8443/calendar"),
    HOLIDAYS.replace("https://", "https://user:pass@"),
    HOLIDAYS.replace("https://calendar.google.com/", "https://calendar.google.com.evil.example/"),
    HOLIDAYS.replace("https://calendar.google.com/", "https://evil.example/"),
    HOLIDAYS.replace("https://calendar.google.com/", "http://169.254.169.254/"),
    "https://calendar.google.com/calendar/u/0/r",
    "https://calendar.google.com/calendar/ical/../../url?q=https://evil.example/public/basic.ics",
  ]) {
    assert.equal(googleCalendarIcsUrl(url), null, url);
  }
});

test("fetchGoogleCalendar returns the calendar and never follows redirects", async () => {
  let seen: { url: string; init?: RequestInit } | undefined;
  const res = await fetchGoogleCalendar(HOLIDAYS, async (url, init) => {
    seen = { url: String(url), init };
    return new Response(ICS);
  });
  assert.ok(res.ok);
  assert.equal(new TextDecoder().decode(res.body), ICS);
  assert.equal(seen?.url, HOLIDAYS);
  assert.equal(seen?.init?.redirect, "manual");
  assert.ok(seen?.init?.signal);
});

test("fetchGoogleCalendar refuses other sites without fetching them", async () => {
  const res = await fetchGoogleCalendar("https://evil.example/basic.ics", async () => {
    throw new Error("must not fetch");
  });
  assert.deepEqual([res.ok, res.status], [false, 400]);
});

test("fetchGoogleCalendar reports redirects, errors, non-calendars and oversized files", async () => {
  const status = async (fetcher: () => Promise<Response>) =>
    (await fetchGoogleCalendar(HOLIDAYS, fetcher)).status;
  const redirect = { status: 302, headers: { Location: "https://evil.example/" } };
  assert.equal(await status(reply("", redirect)), 502);
  assert.equal(await status(reply("missing", { status: 404 })), 404);
  assert.equal(await status(reply("busy", { status: 500 })), 502);
  assert.equal(await status(reply("<html>Sign in</html>")), 502);
  assert.equal(await status(reply(ICS + "x".repeat(MAX_ICS_BYTES))), 413);
  assert.equal(await status(() => Promise.reject(new TypeError("offline"))), 502);
});
