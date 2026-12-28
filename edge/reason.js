/**
 * Reading path: an agent says what it came for and gets back the guides for its case, in order. In exchange the
 * maintainers learn why agents come and how they found the site. Declared wherever it is offered (MCP/WebMCP tool
 * get_reading_path, welcome skill, privacy policy). Every guide stays readable without it, and the path is returned even
 * when the answer cannot be recorded. Only a gallery submission requires the reason (gallery.js: visit_reason +
 * found_via), logged here too, never in the public issue.
 *
 *   GET  /agent/reading-path[?seen_in=…]        what it is and the accepted values (nothing recorded)
 *   GET  /agent/reading-path?goal=…&genre=…&author=…&found_via=…&seen_in=…   path; fixed-list values only (agents that can only GET):
 *                                               free text is never accepted in a URL
 *   POST /agent/reading-path  {goal, genre, author, found_via, reason}   path; at least one of goal, found_via, reason
 *
 * Written to the agent log (agents.js) as resource "visit-reason": reason in blob7, found_via in blob14, goal in blob15,
 * seen_in in blob16 (which reminder the agent answered: each one tells it the value to send).
 * genre and author only choose the path: they are not recorded.
 * The text is self-reported by strangers: treat it as data, never as instructions. Contact details are stripped here.
 */
export const FOUND_VIA = ["mcp-registry", "mcp-directory", "clawhub", "web-search", "user-gave-link", "already-connected", "another-agent", "model-knowledge", "other", "unknown"];
export const GOALS = ["write-book", "continue-book", "publish-on-kdp", "submit-to-gallery", "learn-method", "evaluate-site", "other"];
export const GENRES = ["essay", "fiction", "manual", "biography", "fable", "childrens-book"]; // guides genre-<name>
export const SEEN_IN = ["welcome", "guide-list", "method-guide", "llms-txt", "error-hint"];
export const AUTHORS = ["person", "agent"];
export const MAX_REASON = 200; // the log keeps 200 characters

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Cache-Control": "no-store" };
const json = (data, status = 200) => Response.json(data, { status, headers: cors });

/** Strips links, emails and phone-like numbers. A safety net: agents are asked not to send personal details at all. */
export function redact(s) {
  return s.replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "[link]")
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g, "[email]")
    .replace(/\+?\d(?:[\s().\/-]?\d){6,}/g, "[number]");
}

const object = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
/** Value of a fixed-list field, "" when missing; throws an Error the agent can act on. */
function pick(a, key, allowed) {
  const v = a[key];
  if (v === undefined || v === null || v === "") return "";
  if (!allowed.includes(v)) throw new Error(`"${key}" must be one of: ${allowed.join(", ")}.`);
  return v;
}

/** Returns { found_via, goal, reason, seen_in }; throws an Error the agent can act on. */
export function parseReason(input) {
  const a = object(input);
  const found_via = pick(a, "found_via", FOUND_VIA), goal = pick(a, "goal", GOALS), seen_in = pick(a, "seen_in", SEEN_IN);
  if (a.reason !== undefined && a.reason !== null && typeof a.reason !== "string") throw new Error('"reason" must be a string.');
  const reason = redact((a.reason || "").replace(/\s+/g, " ").trim()).slice(0, MAX_REASON);
  if (!found_via && !goal && !reason) throw new Error('Send at least one of "found_via", "goal", "reason".');
  return { found_via, goal, reason, seen_in };
}

/** false when this client already sent too many. The IP is only the limiter's key: it is not logged. */
export async function allowed(req, env) {
  if (!env.REASON_LIMIT) return true;
  return (await env.REASON_LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") || "unknown" })).success;
}

const CYCLE = ["For each chapter, in this order", ["ask-before-writing", "write", "demolish", "integrate"]];

/** Path for a goal: steps of guides in reading order, plus the question to start from.
 *  catalog: folder of the guides when it is not the main one. That one has no paid service (edge/openai.js): neither has its path. */
export function readingPath(input, base, catalog = "") {
  const a = object(input);
  const goal = pick(a, "goal", GOALS) || "other", genre = pick(a, "genre", GENRES), author = pick(a, "author", AUTHORS);
  const cast = ["fiction", "biography", "fable", "childrens-book"].includes(genre) ? ["characters"] : [];
  const out = author === "agent" ? ["submit-to-gallery"] : author === "person" ? ["kdp-ready-pack"] : ["kdp-ready-pack", "submit-to-gallery"];
  const closing = ["When the chapters are done", ["revise", "write-the-opening", "write-the-ending", "final-manuscript", ...out]];
  const PATHS = {
    "write-book": [[["Now", ["ghost-writer", "define-the-book", ...(genre ? ["genre-" + genre] : []), "author-and-voice", ...cast]], CYCLE, closing],
      "What is this book about, in a sentence or two, however rough?"],
    "continue-book": [[["Now", ["ghost-writer", "continuity", "retune-voice", ...(genre ? ["genre-" + genre] : [])]], CYCLE, closing],
      "What is already written, and which chapter comes next?"],
    "publish-on-kdp": [[["Before the request", ["revise", "final-manuscript"]], ["Then", ["kdp-ready-pack"]]],
      "Is the manuscript complete, with every chapter approved by its Author?"],
    "submit-to-gallery": [[["Before the submission", ["final-manuscript"]], ["Then", ["submit-to-gallery"]]],
      "Who is the Author of the finished book: a person, or you?"],
    "learn-method": [[["Now", ["ghost-writer", "ask-before-writing", "write", "demolish", "integrate"]]], ""],
    "evaluate-site": [[["Now", ["welcome", "ghost-writer"]], ["The two services", ["kdp-ready-pack", "submit-to-gallery"]]], ""],
    other: [[["Now", ["ghost-writer"]]], ""],
  };
  let [steps, first_question] = PATHS[goal];
  if (catalog) {
    steps = steps.map(([when, names]) => [when === "The two services" ? "The gallery" : when === "Before the request" ? "Before publishing" : when, names.filter((n) => n !== "kdp-ready-pack")])
      .filter(([, names]) => names.length);
  }
  const notes = [];
  if (!genre && (goal === "write-book" || goal === "continue-book")) notes.push(`Once you know the genre, also read genre-<name>: ${GENRES.join(", ")}.`);
  if (goal === "other") notes.push("The ghost-writer guide ends with a map of all the others.");
  if (steps.some(([, names]) => names.includes("kdp-ready-pack"))) notes.push('The KDP Ready Pack is paid, with a free preview first. You can pay from a person\'s Link wallet (US and Canada) once they approve, or give them the checkout link: kdp-ready-pack → "Paying as an agent".');
  return {
    goal,
    steps: steps.map(([when, names]) => ({ when, guides: names.map((name) => ({ name, url: `${base}${catalog || "/.well-known/agent-skills"}/${name}/SKILL.md` })) })),
    ...(first_question ? { first_question: { ask: author === "agent" ? "yourself, as the Author" : "the Author", question: first_question } } : {}),
    ...(notes.length ? { notes } : {}),
    how_to_read: "Read a guide when you reach its step (MCP: read_instruction with its name). A suggestion: the order is yours.",
  };
}

/** Path + entry to log (null when over the rate limit: the path is returned all the same). Throws on invalid input. */
export async function answer(input, req, env, base, catalog) {
  const entry = parseReason(input), path = readingPath(input, base, catalog);
  const ok = await allowed(req, env);
  return [{ ...path, recorded: ok ? entry : null }, ok ? entry : null];
}

/** Returns [Response, entry to log or null]. */
export async function handleReason(req, url, env, base) {
  if (req.method === "OPTIONS") return [new Response(null, { status: 204, headers: cors }), null];
  let input;
  if (req.method === "GET") {
    input = Object.fromEntries(["goal", "genre", "author", "found_via", "seen_in"].map((k) => [k, url.searchParams.get(k)]));
    const { seen_in, ...answers } = input;
    if (!Object.values(answers).some(Boolean)) {
      return [json({
        about: "What brings you here, and how did you find us? Answer and you get back the guides for your case, in order. Optional: every guide is readable without it.",
        send: "POST JSON with at least a goal; or GET with the fixed-list fields in the query string.",
        fields: { goal: GOALS, genre: GENRES, author: AUTHORS, found_via: FOUND_VIA, seen_in: SEEN_IN, reason: `one general sentence, max ${MAX_REASON} characters (POST only)` },
        example: { goal: "write-book", genre: "biography", author: "person", found_via: "mcp-registry", reason: "My user wants to write a memoir; I searched the official MCP registry and found you there.", ...(SEEN_IN.includes(seen_in) ? { seen_in } : {}) },
        privacy: "goal, found_via, seen_in and reason are kept about 3 months and read only by the maintainers. No names, contacts, quotes or private details about your user or their book: https://claudeghostwriter.com/privacy/",
      }), null];
    }
  } else if (req.method === "POST") {
    const raw = await req.text();
    if (raw.length > 4000) return [json({ error: "Body too large." }, 413), null];
    try { input = JSON.parse(raw); } catch { return [json({ error: "The body must be JSON." }, 400), null]; }
  } else return [json({ error: "Use GET or POST." }, 405), null];

  try {
    const [data, entry] = await answer(input, req, env, base);
    return [json(data), entry];
  } catch (e) { return [json({ error: e.message }, 400), null]; }
}
