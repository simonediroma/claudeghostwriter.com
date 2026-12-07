/**
 * Opt-in progress pings from the Ghost Writer plugin (decision 2026-12-07): measures the writing funnel
 * (onboarding → chapters → manuscript → export/publish) without any content of the book.
 *
 *   GET or POST /t?e=<event>&v=<plugin version>&id=<install id>[&n=<number>][&preset=<genre preset>][&lang=<xx>]
 *   → 204, always (an invalid ping is dropped silently: the plugin must never wait on it or show an error).
 *
 * Accepted only:
 *   e       one of EVENTS
 *   v       plugin version, e.g. 1.10.0
 *   id      random UUID chosen by the plugin once per book project (book.config.json → telemetry.id):
 *           not linked to a person, an account or an IP
 *   n       optional integer 0-9999 (chapter number, word count in thousands…)
 *   preset  optional genre preset, [a-z-]{1,30}
 *   lang    optional book language, 2 letters
 * Anything else is ignored. No IP, no user agent, no text is stored.
 *
 * Workers Analytics Engine, dataset "plugin_telemetry" (binding TELEMETRY):
 *   index1 event   blob1 event   blob2 version   blob3 id   blob4 preset   blob5 lang   blob6 country
 *   double1 1 (count)   double2 n
 * Report: python edge/agent_report.py --telemetry
 */

export const EVENTS = [
  "onboarding_done",   // start / wizard finished: book.config.json and outline.md ready
  "chapter_complete",  // a chapter reached status: complete (n = chapter number)
  "review_done",       // review macro finished on a chapter (n = chapter number)
  "finish_started",    // finish macro started
  "manuscript_final",  // manuscript-final done (n = word count in thousands)
  "export",            // export-pdf / -epub / -docx (preset field unused; n unused)
  "kdp_started",       // export-kdp started (before any upload)
  "site_built",        // site built
  "podcast_built",     // podcast built (n = episodes)
  "gallery_submitted", // gallery entry sent
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

const noContent = () =>
  new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } });

/** Parses and validates a ping. Returns the clean record or null. */
export function parsePing(params) {
  const get = (k) => String(params.get(k) || "").trim().toLowerCase();
  const e = get("e"), v = get("v"), id = get("id");
  if (!EVENTS.includes(e) || !VERSION.test(v) || !UUID.test(id)) return null;
  const nRaw = get("n");
  const n = /^\d{1,4}$/.test(nRaw) ? Number(nRaw) : 0;
  const preset = /^[a-z-]{1,30}$/.test(get("preset")) ? get("preset") : "";
  const lang = /^[a-z]{2}$/.test(get("lang")) ? get("lang") : "";
  return { e, v, id, n, preset, lang };
}

/** Returns [Response, detail for the agent log] or null when the path is not ours. */
export async function handleTelemetry(req, url, env) {
  if (url.pathname !== "/t") return null;
  if (req.method === "OPTIONS") return [noContent(), "options"];
  if (req.method !== "GET" && req.method !== "POST") return [noContent(), "bad-method"];
  let params = url.searchParams;
  if (req.method === "POST" && Number(req.headers.get("Content-Length") || 0) <= 2000) {
    try {
      const body = await req.text();
      if (body) params = new URLSearchParams(/^\s*\{/.test(body) ? Object.entries(JSON.parse(body)).map(([k, x]) => [k, String(x)]) : body);
    } catch { /* invalid body: dropped below */ }
  }
  const p = parsePing(params);
  if (!p) return [noContent(), "invalid"];
  if (env && env.TELEMETRY) {
    try {
      env.TELEMETRY.writeDataPoint({
        indexes: [p.e],
        blobs: [p.e, p.v, p.id, p.preset, p.lang, (req.cf && req.cf.country) || ""],
        doubles: [1, p.n],
      });
    } catch { /* telemetry must never break anything */ }
  }
  return [noContent(), p.e];
}
