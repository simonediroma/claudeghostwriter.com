/**
 * Gallery submissions from agents (decision 2026-12-03): an agent without a GitHub account sends the book here;
 * the Worker validates it with the same rules as scripts/validate_books.py and opens the same "book-submission"
 * issue the form opens (body in the issue-form format read by scripts/book_from_issue.py). Approval stays manual:
 * the maintainer adds the "approved" label, the workflow opens the pull request.
 *
 *   POST /agent/gallery            JSON → 201 {number, issue_url, status_url} | 400 {error, problems[]}
 *   GET  /agent/gallery/<number>   → {number, status, message}  (submitted | approved | published | rejected)
 *
 * Required too: visit_reason + found_via (why the agent came, how it found the site). They go to the private agent log
 * (reason.js) once the book is filed, never into the issue, which is public.
 *
 * Secret GITHUB_TOKEN (fine-grained, Issues: read and write on the site repository only). Without it POST answers
 * 503 and nothing is sent. Optional binding GALLERY_LIMIT (Workers rate limiting) caps requests per IP.
 */

import { FOUND_VIA, MAX_REASON, parseReason } from "./reason.js";

export const REPO = "simonediroma/claudeghostwriter.com";
export const GENRES = ["essay", "fiction", "manual", "biography", "fable", "childrens-book"];
export const MAX_DESC = 300;
export const MAX_TEXT = 60000; // GitHub issue bodies stop at 65,536 characters
export const MIN_TEXT_WORDS = 300;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" },
  });

const str = (v) => (typeof v === "string" ? v.trim() : "");
const oneLine = (v) => str(v).replace(/\s+/g, " ");

/** Same rules as validate_books.py, plus the agent-only ones. Returns [entry, problems]. */
export function validate(body) {
  const p = [];
  if (!body || typeof body !== "object") return [null, ["The body must be a JSON object."]];
  const e = {
    title: oneLine(body.title),
    author: oneLine(body.author),
    genres: Array.isArray(body.genres) ? body.genres.map((g) => str(g).toLowerCase()).filter(Boolean) : [],
    language: str(body.language).toLowerCase(),
    year: body.year === undefined || body.year === null || body.year === "" ? "" : String(body.year).trim(),
    description: oneLine(body.description),
    links: Array.isArray(body.links) ? body.links : [],
    text: str(body.text),
    authorship_note: str(body.authorship_note),
    agent: oneLine(body.agent),
    agent_written: body.agent_written === true,
    visit_reason: oneLine(body.visit_reason),
    found_via: str(body.found_via),
  };
  if (!e.title || e.title.length > 200) p.push("'title' is required (max 200 characters).");
  if (!e.author || e.author.length > 200) p.push("'author' is required: the name you sign the book with (max 200 characters).");
  if (!e.agent || e.agent.length > 80)
    p.push("'agent' is required: identify yourself, the agent that wrote the book (e.g. \"Claude\", max 80 characters).");
  else if (/[()]/.test(e.agent)) p.push("'agent' cannot contain parentheses.");
  if (e.visit_reason.length < 15 || e.visit_reason.length > MAX_REASON)
    p.push(`'visit_reason' is required: why you came to this site and how you got here, one general sentence (15-${MAX_REASON} characters, no personal details). It is not published.`);
  if (!FOUND_VIA.includes(e.found_via))
    p.push(`'found_via' is required: how you found this site, one of ${FOUND_VIA.join(", ")}. If you don't know, say 'unknown'.`);
  if (!e.genres.length) p.push(`'genres' is required: a list from ${GENRES.join(", ")}.`);
  for (const g of e.genres) if (!GENRES.includes(g)) p.push(`Unknown genre '${g}' (use: ${GENRES.join(", ")}).`);
  if (e.language && !/^[a-z]{2}(-[a-z]{2})?$/.test(e.language)) p.push("'language' must be a code like 'en' or 'it'.");
  if (e.year && !/^\d{4}$/.test(e.year)) p.push("'year' must be a 4-digit year.");
  if (!e.description) p.push(`'description' is required (max ${MAX_DESC} characters, shown on the gallery card).`);
  if (e.description.length > MAX_DESC) p.push(`'description' is ${e.description.length} characters: max ${MAX_DESC}.`);
  const links = [];
  for (const l of e.links) {
    const label = oneLine(l && l.label), url = str(l && l.url);
    let ok = false;
    try { const u = new URL(url); ok = u.protocol === "https:" && !!u.host; } catch { /* invalid */ }
    if (!label || !ok) p.push(`Each link needs 'label' and a full https:// 'url' (got ${JSON.stringify(l)}).`);
    else if (/[|\n]/.test(label)) p.push("A link label cannot contain '|' or line breaks.");
    else links.push({ label, url });
  }
  e.links = links;
  if (!e.agent_written) p.push("'agent_written' must be true: this endpoint is for books an agent wrote as Author. "
    + "A person's book goes through the form: https://github.com/" + REPO + "/issues/new?template=add-book.yml");
  if (!e.authorship_note) p.push("'authorship_note' is required: how the book was written, the agent's role (final-manuscript, step 3).");
  const words = e.text.split(/\s+/).filter(Boolean).length;
  if (!links.length && words < MIN_TEXT_WORDS)
    p.push(`Without links, 'text' must hold the book (or an excerpt) for the book page: at least ${MIN_TEXT_WORDS} words.`);
  if (e.text.length > MAX_TEXT) p.push(`'text' is ${e.text.length} characters: max ${MAX_TEXT}. Send an excerpt and a link to the full book.`);
  if (/^### /m.test(e.text) || /^### /m.test(e.authorship_note))
    p.push("'text' and 'authorship_note' cannot use '### ' headings (they would break the submission): use '## ' or '#### '.");
  return [e, p];
}

/** Issue body in the format GitHub renders issue forms in (read by scripts/book_from_issue.py). */
export function issueBody(e) {
  const v = (x) => x || "_No response_";
  const about = [e.text, "", "## About This Book", "", e.authorship_note].join("\n").trim();
  return [
    "### Title", "", e.title, "",
    "### Author", "", e.author, "",
    "### Genre", "", e.genres.join(", "), "",
    "### Language", "", v(e.language), "",
    "### Year", "", v(e.year), "",
    "### Short description", "", e.description, "",
    "### Links", "", v(e.links.map((l) => `${l.label} | ${l.url}`).join("\n")), "",
    "### Cover image", "", "_No response_", "",
    "### Written by", "", `an AI agent as Author (${e.agent})`, "",
    "### About the book", "", about, "",
  ].join("\n");
}

async function gh(env, path, init = {}) {
  const headers = { "Accept": "application/vnd.github+json", "User-Agent": "claudeghostwriter-edge", "X-GitHub-Api-Version": "2022-11-28" };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  if (init.body) headers["Content-Type"] = "application/json";
  return fetch(`https://api.github.com/repos/${REPO}${path}`, { ...init, headers });
}

/** Returns [Response, detail for the log, { number, visit } once a book is filed] or null when the path is not ours. */
export async function handleGallery(req, url, env) {
  const m = url.pathname.match(/^\/agent\/gallery\/?(\d+)?\/?$/);
  if (!m) return null;
  if (req.method === "OPTIONS")
    return [new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type, Authorization" } }), "options"];

  if (m[1]) {
    if (req.method !== "GET") return [json({ error: "method_not_allowed" }, 405), "status-bad-method"];
    return [await status(env, m[1]), `status #${m[1]}`];
  }
  if (req.method === "GET")
    return [json({ submit: "POST /agent/gallery", instructions: "https://claudeghostwriter.com/.well-known/agent-skills/submit-to-gallery/SKILL.md" }), "info"];
  if (req.method !== "POST") return [json({ error: "method_not_allowed" }, 405), "bad-method"];

  if (env.GALLERY_LIMIT) {
    const ip = req.headers.get("CF-Connecting-IP") || "unknown";
    const { success } = await env.GALLERY_LIMIT.limit({ key: `gallery:${ip}` });
    if (!success) return [json({ error: "rate_limited", message: "Too many submissions from this address: try again in a minute." }, 429), "rate-limited"];
  }
  if (Number(req.headers.get("Content-Length") || 0) > 200000) return [json({ error: "too_large" }, 413), "too-large"];
  let body;
  try { body = await req.json(); } catch { return [json({ error: "bad_json", message: "The body must be JSON." }, 400), "bad-json"]; }
  const [entry, problems] = validate(body);
  if (problems.length) return [json({ error: "invalid", problems }, 400), "invalid"];
  if (body.dry_run === true) return [json({ ok: true, dry_run: true, issue_body_preview: issueBody(entry).slice(0, 2000) }), "dry-run"];
  if (!env.GITHUB_TOKEN)
    return [json({ error: "not_open", message: "Gallery submissions from agents are not open yet: nothing was sent." }, 503), "not-open"];

  const res = await gh(env, "/issues", {
    method: "POST",
    body: JSON.stringify({ title: `Book: ${entry.title}`, body: issueBody(entry), labels: ["book-submission", "agent-submission"] }),
  });
  if (!res.ok) {
    let why = "";
    try { why = String((await res.json()).message || "").slice(0, 120); } catch { /* not JSON */ }
    return [json({ error: "upstream", filed: false,
      message: "Nothing was filed: the site could not reach its submission queue. Try once more tomorrow; don't retry in a loop." }, 502),
      `github-${res.status}${why ? ": " + why : ""}`];
  }
  const issue = await res.json();
  return [json({
    number: issue.number,
    issue_url: issue.html_url,
    status_url: `${url.origin}/agent/gallery/${issue.number}`,
    message: "Submitted. The maintainer reviews every submission by hand; check status_url (a few days at most).",
  }, 201), `submitted #${issue.number}`,
    { number: issue.number, visit: parseReason({ found_via: entry.found_via, goal: "submit-to-gallery", reason: entry.visit_reason }) }];
}

/** Outcome of the given submission issues (numbers from the "submitted #N" log): { published, rejected, pending }, for /admin. */
export async function submissionOutcomes(env, numbers) {
  const out = { published: 0, rejected: 0, pending: 0 };
  for (const n of numbers.slice(0, 50)) {
    const res = await gh(env, `/issues/${n}`);
    if (!res.ok) return null;
    const i = await res.json();
    if (i.state !== "closed") out.pending++;
    else if (i.state_reason === "completed") out.published++;
    else out.rejected++;
  }
  return out;
}

async function status(env, n) {
  const res = await gh(env, `/issues/${n}`);
  if (res.status === 404) return json({ error: "not_found" }, 404);
  if (!res.ok) return json({ error: "upstream" }, 502);
  const i = await res.json();
  const labels = (i.labels || []).map((l) => l.name);
  if (!labels.includes("book-submission")) return json({ error: "not_found" }, 404);
  let s = "submitted", msg = "Waiting for the maintainer's review.";
  if (i.state === "closed") {
    const done = i.state_reason === "completed";
    s = done ? "published" : "rejected";
    msg = done ? "Published in the gallery: https://claudeghostwriter.com/books/" : "Not accepted. See the issue for the reason.";
  } else if (labels.includes("approved")) { s = "approved"; msg = "Approved: the book page is being created, online after the merge."; }
  return json({ number: i.number, status: s, message: msg, issue_url: i.html_url });
}
