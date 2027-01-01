/**
 * "edge" Worker: sits in front of GitHub Pages (route <domain>/*, Cloudflare proxy active).
 *
 *  - Link header (RFC 8288) on every HTML page, for discovery by agents.
 *  - Accept: text/markdown → serves the markdown version generated at build time (<path>/index.md),
 *    with Content-Type: text/markdown, Vary: Accept and x-markdown-tokens.
 *  - Correct Content-Type and CORS for agent files (llms.txt, .md, /.well-known/*).
 *  - Everything else passes through to the origin unchanged, cached at the edge (cachePolicy): hashed assets 1 year,
 *    other static files 1 day, pages and agent files 10 minutes (as GitHub Pages' own max-age).
 *
 *  - /.well-known/search?q= → search for agents in Markdown (search.js) over the index generated at build time.
 *  - /a2a and /.well-known/agent-card.json → A2A (a2a.js): the same instructions via Agent2Agent.
 *  - /mcp → MCP server (Streamable HTTP) with the site tools defined in site.js (the same as WebMCP).
 *  - /agent/reading-path → an agent says what it came for and gets the guides for its case (reason.js; also MCP get_reading_path).
 *  - /room/mcp and /agent/room → writing room for two agents (room.js), stored in the BookRoom Durable Object.
 *  - /admin → private dashboard over the agent log (admin.js), login form with the ADMIN_PASSWORD secret (admin-auth.js).
 *  - Log: every request (except static assets) is classified — agent, crawler or person — and
 *    written to Analytics Engine (agents.js). Observation only: no blocking.
 *  - Optional identification (oauth.js): OAuth 2.1 + auth.md "anonymous". Whoever sends a valid token is
 *    logged under its name; whoever doesn't is accepted all the same. Never 401.
 *
 * Configuration in wrangler.toml → [vars] BASE, LINKS (lines "url; rel=...").
 */
import { classify, isMonitor, logEvent, monitorName, resourceOf } from "./agents.js";
import { handleA2A } from "./a2a.js";
import { handleMcp } from "./mcp.js";
import { handleAdmin } from "./admin.js";
import { handleGallery } from "./gallery.js";
import { answer, handleReason } from "./reason.js";
import { BookRoom, handleRoomHttp, handleRoomMcp } from "./room.js";
import { handleSearch } from "./search.js";
import { handleOAuth, identify } from "./oauth.js";
import { site } from "./site.js";
import { OPENAI_CATALOG, openaiSite } from "./openai.js";

export { BookRoom }; // Durable Object class (wrangler.toml)

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return handleAdmin(req, url, env, new URL(env.BASE || url.origin).host); // not logged
    // The KDP page moved (2027-01); ?src= and the Markdown version follow.
    const moved = url.pathname.match(/^\/kdp-ready-pack(\/(?:index\.md)?)?$/);
    if (moved && (req.method === "GET" || req.method === "HEAD")) return Response.redirect(`${env.BASE || url.origin}/claude-kdp-skill${moved[1] || "/"}${url.search}`, 301);
    const who = classify(req, url);
    const id = await identify(req, env);
    if (id.signal) {
      who.signals = [who.signals, id.signal].filter(Boolean).join(",");
      who.client = id.client;
      if (id.client && who.kind === "human") Object.assign(who, { kind: "agent", agent: "oauth-agent", operator: "unknown" });
    }
    const host = new URL(env.BASE || url.origin).host;
    const log = (res, resource, detail = "", extra = {}) => {
      logEvent(env, host, who, { resource, detail, path: url.pathname, method: req.method, status: res.status,
        bytes: Number(res.headers.get("Content-Length")) || 0, country: (req.cf && req.cf.country) || "", ...extra });
      return res;
    };

    const auth = await handleOAuth(req, url, env, site.info.title);
    if (auth) return log(auth[0], "auth", auth[1]);

    if (url.pathname.startsWith("/agent/gallery")) {
      const g = await handleGallery(req, url, env);
      if (g) {
        // Why the agent came (required to submit): logged with the submission's path, so it can be matched to the book.
        if (g[2]) log(g[0], "visit-reason", g[2].visit.reason, { path: `/agent/gallery/${g[2].number}`, foundVia: g[2].visit.found_via, goal: g[2].visit.goal });
        return log(g[0], "gallery", g[1]);
      }
    }

    if (url.pathname === "/agent/reading-path") {
      const [res, entry] = await handleReason(req, url, env, env.BASE || url.origin);
      return entry ? log(res, "visit-reason", entry.reason, { foundVia: entry.found_via, goal: entry.goal, seenIn: entry.seen_in }) : res;
    }

    if (/^\/agent\/room\/?$/.test(url.pathname)) {
      const [res, detail] = await handleRoomHttp(req, env);
      return log(res, "room", detail);
    }
    if (/^\/room\/mcp\/?$/.test(url.pathname)) {
      const calls = [], t0 = Date.now();
      const ctx = { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o), onCall: (c) => calls.push(c) };
      const res = await handleRoomMcp(req, env, ctx);
      if (who.kind !== "monitor" && isMonitor(ctx.client)) Object.assign(who, { kind: "monitor", agent: monitorName(ctx.client), operator: "unknown" });
      return log(res, "room", calls.join(" ") || req.method, { mcpClient: ctx.client, ms: Date.now() - t0, errors: ctx.errors });
    }

    if (url.pathname === "/.well-known/search") {
      const [res, q] = await handleSearch(req, url, { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o) }, site.info.title);
      return log(res, "search", q);
    }

    if (url.pathname === "/a2a" || url.pathname === "/.well-known/agent-card.json" || url.pathname === "/.well-known/agent.json") {
      const [res, detail] = await handleA2A(req, site, { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o) });
      return log(res, url.pathname === "/a2a" ? "a2a" : "catalog", detail);
    }

    const openai = /^\/openai\/mcp\/?$/.test(url.pathname);
    if (openai || url.pathname === "/mcp" || url.pathname === "/mcp/") {
      const calls = [], reasons = [], t0 = Date.now();
      const ctx = { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o), onCall: (c) => calls.push(c), ...(openai ? { catalog: OPENAI_CATALOG } : {}),
        readingPath: async (args) => {
          const [data, entry] = await answer(args, req, env, ctx.base, ctx.catalog);
          if (entry) reasons.push(entry);
          return data;
        } };
      const res = await handleMcp(req, openai ? openaiSite : site, ctx);
      // An MCP client that names itself as a probe/directory is a monitor, whatever its User-Agent.
      if (who.kind !== "monitor" && isMonitor(ctx.client)) Object.assign(who, { kind: "monitor", agent: monitorName(ctx.client), operator: "unknown" });
      for (const e of reasons) log(res, "visit-reason", e.reason, { mcpClient: ctx.client, foundVia: e.found_via, goal: e.goal, seenIn: e.seen_in });
      return log(res, "mcp", calls.join(" ") || req.method, { mcpClient: ctx.client, ms: Date.now() - t0, errors: ctx.errors });
    }
    const [resource, detail] = resourceOf(url, req);
    const accept = req.headers.get("Accept") || "";

    if ((req.method === "GET" || req.method === "HEAD") && wantsMarkdown(accept) && !hasExtension(url.pathname)) {
      const md = await fetchMarkdown(req, url);
      if (md) return log(md, "markdown", url.pathname);
    }

    const policy = cachePolicy(req.method, url.pathname);
    const res = await fetch(req, policy ? { cf: policy.cf } : undefined);
    const type = res.headers.get("Content-Type") || "";
    const headers = new Headers(res.headers);
    if (policy?.browser && res.ok) headers.set("Cache-Control", policy.browser);

    if (type.includes("text/html")) {
      const p = url.pathname;
      const page = p.endsWith("/") ? p : hasExtension(p) ? p.replace(/[^/]*$/, "") : p + "/";
      const alt = res.ok ? `<${page}index.md>; rel="alternate"; type="text/markdown"` : "";
      headers.append("Link", [links(env), alt].filter(Boolean).join(", "));
      headers.append("Vary", "Accept");
    } else if (res.ok) {
      const t = agentType(url.pathname);
      if (t) headers.set("Content-Type", t);
      if (t || url.pathname.startsWith("/.well-known/")) headers.set("Access-Control-Allow-Origin", "*");
    }
    return log(new Response(res.body, { status: res.status, statusText: res.statusText, headers }), resource, detail);
  },
};

/**
 * Edge cache for pass-through GET/HEAD (null = leave as is). Cloudflare caches only static extensions by default,
 * for as long as the origin says (GitHub Pages: max-age=600), and never HTML.
 *  - hashed files (Hugo fingerprints, image processing "_hu<digits>"): 1 year at the edge and in the browser
 *  - other static files: 1 day at the edge, 1 hour in the browser
 *  - pages and agent files: 10 minutes at the edge and in the browser, so a site deploy shows within 10 minutes
 * The browser value is always set here: with an edge TTL, Cloudflare would otherwise send the zone's Browser Cache
 * TTL (4 hours).
 * Errors are cached briefly (404: 1 minute) or not at all (5xx).
 */
export function cachePolicy(method, path) {
  if (method !== "GET" && method !== "HEAD") return null;
  const ttl = (ok) => ({ cacheEverything: true, cacheTtlByStatus: { "200-299": ok, "404": 60, "500-599": 0 } });
  const ext = (path.split("/").pop().match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || "";
  if (/\.[0-9a-f]{32,}\.(css|js)$|_hu[0-9a-f]*\d{6,}[^/]*\.(webp|png|jpe?g|gif|avif)$/i.test(path)) {
    return { cf: ttl(31536000), browser: "public, max-age=31536000, immutable" };
  }
  if (/^(png|jpe?g|webp|gif|avif|svg|ico|css|js|woff2?|ttf|pdf|epub|zip|plugin|mp3|m4a)$/.test(ext)) return { cf: ttl(86400), browser: "public, max-age=3600" };
  return { cf: ttl(600), browser: "public, max-age=600" };
}

/** Correct Content-Type for agent files (GitHub Pages would serve them as octet-stream or text/plain). */
export function agentType(path) {
  if (path === "/.well-known/api-catalog") return "application/linkset+json";
  if (path === "/.well-known/ai-catalog.json" || path === "/.well-known/ard.json") return "application/ai-catalog+json";
  if (path === "/welcome.json") return "application/json";
  if (path === "/.well-known/openai-apps-challenge") return "text/plain; charset=utf-8"; // token file: see openai/ghost-writer/README.md
  if (path.startsWith("/.well-known/") && path.endsWith(".json")) return "application/json";
  if (path.endsWith(".md")) return "text/markdown; charset=utf-8";
  if (/^\/llms(-full)?\.txt$/.test(path)) return "text/plain; charset=utf-8";
  return "";
}

/** true if the client prefers markdown to HTML (q-value of text/markdown ≥ text/html). */
export function wantsMarkdown(accept) {
  const q = (type) => {
    for (const part of accept.toLowerCase().split(",")) {
      const [t, ...params] = part.trim().split(";");
      if (t.trim() !== type) continue;
      const p = params.map((x) => x.trim()).find((x) => x.startsWith("q="));
      return p ? parseFloat(p.slice(2)) || 0 : 1;
    }
    return -1;
  };
  const md = q("text/markdown");
  return md > 0 && md >= q("text/html");
}

function hasExtension(path) {
  return /\.[a-z0-9]+$/i.test(path.split("/").pop());
}

async function fetchMarkdown(req, url) {
  const path = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
  const mdUrl = new URL(path + "index.md", url);
  const res = await fetch(new Request(mdUrl, { method: req.method, headers: { "User-Agent": req.headers.get("User-Agent") || "" } }),
    { cf: cachePolicy("GET", mdUrl.pathname).cf });
  if (!res.ok) return null;
  const text = req.method === "HEAD" ? "" : await res.text();
  return new Response(req.method === "HEAD" ? null : text, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Vary": "Accept",
      "x-markdown-tokens": String(Math.ceil(text.length / 4)),
      "Content-Location": mdUrl.pathname,
      "Cache-Control": "public, max-age=600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function links(env) {
  return String(env.LINKS || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [u, ...params] = l.split(";");
      return `<${u.trim()}>` + params.map((p) => "; " + p.trim()).join("");
    })
    .join(", ");
}
