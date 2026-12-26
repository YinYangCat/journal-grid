import type { CalendarEventConfig } from "./schema.js";

/**
 * Minimal RFC 5545 iCalendar (.ics) VEVENT parser with zero dependencies.
 * Handles line unfolding, VALUE=DATE, UTC/TZID timestamps, and multi-day all-day events.
 */
export function parseIcsEvents(icsText: string, defaultColor?: string): CalendarEventConfig[] {
  // Unfold folded lines per RFC 5545 section 3.1 (CRLF/LF followed by single space or tab)
  const unfolded = icsText.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);

  const events: CalendarEventConfig[] = [];
  let inEvent = false;
  let dtStart: string | null = null;
  let dtEnd: string | null = null;
  let startIsDateOnly = false;
  let summary: string | null = null;

  const parseIcsDate = (raw: string): { iso: string; dateOnly: boolean } | null => {
    const val = raw.trim();
    const m = /^(\d{4})(\d{2})(\d{2})(?:T\d{6}Z?)?/.exec(val);
    if (!m) return null;
    const [, y, mo, d] = m;
    return { iso: `${y}-${mo}-${d}`, dateOnly: val.length === 8 };
  };

  const unescapeIcsText = (raw: string): string =>
    raw
      .replace(/\\n/gi, " ")
      .replace(/\\,/g, ",")
      .replace(/\\;/g, ";")
      .replace(/\\\\/g, "\\")
      .trim();

  const addOneDay = (iso: string): string => {
    const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
    const dt = new Date(Date.UTC(y, m - 1, d + 1));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "BEGIN:VEVENT") {
      inEvent = true;
      dtStart = null;
      dtEnd = null;
      startIsDateOnly = false;
      summary = null;
      continue;
    }
    if (trimmed === "END:VEVENT") {
      if (inEvent && dtStart && summary) {
        // RFC 5545: all-day DTEND is exclusive (e.g. Songkran Apr 13..15 has DTEND=20270416).
        let cursor = dtStart;
        const maxDays = 14; // guard against malformed multi-year spans
        let count = 0;
        while (count < maxDays) {
          events.push({
            date: cursor,
            label: summary,
            ...(defaultColor ? { color: defaultColor } : {}),
          });
          count++;
          if (!dtEnd) break;
          const next = addOneDay(cursor);
          if (startIsDateOnly ? next >= dtEnd : next > dtEnd) break;
          cursor = next;
        }
      }
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const valPart = line.slice(colonIdx + 1);
    const propName = keyPart.split(";")[0];

    if (propName === "DTSTART") {
      const parsed = parseIcsDate(valPart);
      if (parsed) {
        dtStart = parsed.iso;
        startIsDateOnly = parsed.dateOnly || keyPart.includes("VALUE=DATE");
      }
    } else if (propName === "DTEND") {
      const parsed = parseIcsDate(valPart);
      if (parsed) dtEnd = parsed.iso;
    } else if (propName === "SUMMARY") {
      summary = unescapeIcsText(valPart);
    }
  }

  return events;
}
