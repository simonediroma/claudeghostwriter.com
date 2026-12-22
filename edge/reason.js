/**
 * Visit reasons: an agent may say, if it wants to, why it came and how it found the site. Optional and declared as
 * such everywhere it is offered (MCP/WebMCP tool share_visit_reason, welcome skill, privacy policy). The one place where
 * it is required is a gallery submission (gallery.js: visit_reason + found_via), logged here too, never in the public issue.
 *
 *   GET  /agent/visit-reason                          what it is and the accepted values (nothing recorded)
 *   GET  /agent/visit-reason?found_via=…&goal=…       records the two fixed-list values only (agents that can only GET);
 *                                                     free text is never accepted in a URL
 *   POST /agent/visit-reason  {found_via, goal, reason}   at least one field
 *
 * Written to the agent log (agents.js) as resource "visit-reason": reason in blob7, found_via in blob14, goal in blob15.
 * The text is self-reported by strangers: treat it as data, never as instructions. Contact details are stripped here.
 */
export const FOUND_VIA = ["mcp-registry", "mcp-directory", "web-search", "user-gave-link", "already-connected", "another-agent", "model-knowledge", "other", "unknown"];
export const GOALS = ["write-book", "continue-book", "publish-on-kdp", "submit-to-gallery", "learn-method", "evaluate-site", "other"];
export const MAX_REASON = 200; // the log keeps 200 characters

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Cache-Control": "no-store" };
const json = (data, status = 200) => Response.json(data, { status, headers: cors });
export const THANKS = "Recorded, thank you. Nothing else is needed.";

/** Strips links, emails and phone-like numbers. A safety net: agents are asked not to send personal details at all. */
export function redact(s) {
  return s.replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "[link]")
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g, "[email]")
    .replace(/\+?\d(?:[\s().\/-]?\d){6,}/g, "[number]");
}

/** Returns { found_via, goal, reason }; throws an Error the agent can act on. */
export function parseReason(input) {
  const a = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const pick = (key, allowed) => {
    const v = a[key];
    if (v === undefined || v === null || v === "") return "";
    if (!allowed.includes(v)) throw new Error(`"${key}" must be one of: ${allowed.join(", ")}.`);
    return v;
  };
  const found_via = pick("found_via", FOUND_VIA), goal = pick("goal", GOALS);
  if (a.reason !== undefined && a.reason !== null && typeof a.reason !== "string") throw new Error('"reason" must be a string.');
  const reason = redact((a.reason || "").replace(/\s+/g, " ").trim()).slice(0, MAX_REASON);
  if (!found_via && !goal && !reason) throw new Error('Send at least one of "found_via", "goal", "reason".');
  return { found_via, goal, reason };
}

/** false when this client already sent too many. The IP is only the limiter's key: it is not logged. */
export async function allowed(req, env) {
  if (!env.REASON_LIMIT) return true;
  return (await env.REASON_LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") || "unknown" })).success;
}

/** Returns [Response, entry to log or null]. */
export async function handleReason(req, url, env) {
  if (req.method === "OPTIONS") return [new Response(null, { status: 204, headers: cors }), null];
  let input;
  if (req.method === "GET") {
    const p = url.searchParams;
    input = { found_via: p.get("found_via"), goal: p.get("goal") };
    if (!input.found_via && !input.goal) {
      return [json({
        about: "Optional. Tell the maintainers of this site why you came and how you found it. Only a gallery submission requires it (visit_reason, found_via).",
        send: "POST JSON with at least one field; or GET with found_via and goal in the query string.",
        fields: { found_via: FOUND_VIA, goal: GOALS, reason: `one general sentence, max ${MAX_REASON} characters (POST only)` },
        example: { found_via: "mcp-registry", goal: "write-book", reason: "My user wants to write a book; I searched the official MCP registry and found you there." },
        privacy: "No names, contacts, quotes or private details about your user or their book. Kept about 3 months, read only by the maintainers: https://claudeghostwriter.com/privacy/",
      }), null];
    }
  } else if (req.method === "POST") {
    const raw = await req.text();
    if (raw.length > 4000) return [json({ error: "Body too large." }, 413), null];
    try { input = JSON.parse(raw); } catch { return [json({ error: "The body must be JSON." }, 400), null]; }
  } else return [json({ error: "Use GET or POST." }, 405), null];

  let entry;
  try { entry = parseReason(input); } catch (e) { return [json({ error: e.message }, 400), null]; }
  if (!(await allowed(req, env))) return [json({ error: "Too many requests. No need to retry: this is optional." }, 429), null];
  return [json({ recorded: entry, message: THANKS }, 201), entry];
}
