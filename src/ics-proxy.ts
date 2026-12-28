export const MAX_ICS_BYTES = 5 * 1024 * 1024; // 5 MB cap to stay inside free-tier Worker memory
const FETCH_TIMEOUT_MS = 10_000;

export type IcsProxyResult =
  | { ok: true; status: 200; body: Uint8Array<ArrayBuffer> }
  | { ok: false; status: 400 | 404 | 413 | 502; error: string };

/**
 * Returns the clean URL of a Google Calendar .ics link, or null for any other link.
 *
 * This allowlist is what stops the public Worker from fetching arbitrary sites.
 */
export function googleCalendarIcsUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.origin !== "https://calendar.google.com" || url.username || url.password) return null;
  if (!/^\/calendar\/ical\/[^/]+\/(public|private-[^/]+)\/(basic|full)\.ics$/.test(url.pathname)) {
    return null;
  }
  return url.origin + url.pathname;
}

/** Downloads a Google Calendar .ics file. Secret links are never logged or put in errors. */
export async function fetchGoogleCalendar(
  rawUrl: string,
  fetcher: (url: string, init?: RequestInit) => Promise<Response> = (url, init) => fetch(url, init),
): Promise<IcsProxyResult> {
  const url = googleCalendarIcsUrl(rawUrl);
  if (!url) return { ok: false, status: 400, error: "Only Google Calendar .ics links are supported." };

  try {
    const res = await fetcher(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (res.status === 404) return { ok: false, status: 404, error: "Google Calendar link not found." };
    if (res.status !== 200 || !res.body) {
      return { ok: false, status: 502, error: `Google Calendar returned HTTP ${res.status}.` };
    }

    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body.getReader();
    for (let read = await reader.read(); !read.done; read = await reader.read()) {
      size += read.value.byteLength;
      if (size > MAX_ICS_BYTES) {
        await reader.cancel();
        return { ok: false, status: 413, error: "Calendar is larger than 5 MB." };
      }
      chunks.push(read.value);
    }

    const body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    if (!new TextDecoder().decode(body.subarray(0, 64)).startsWith("BEGIN:VCALENDAR")) {
      return { ok: false, status: 502, error: "Google did not return a calendar." };
    }
    return { ok: true, status: 200, body };
  } catch {
    return { ok: false, status: 502, error: "Could not reach Google Calendar." };
  }
}
