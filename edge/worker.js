/**
 * "edge" Worker: sits in front of GitHub Pages (route <domain>/*, Cloudflare proxy active).
 *
 *  - Link header (RFC 8288) on every HTML page, for discovery by agents.
 *  - Accept: text/markdown → serves the markdown version generated at build time (<path>/index.md),
 *    with Content-Type: text/markdown, Vary: Accept and x-markdown-tokens.
 *  - Correct Content-Type and CORS for agent files (llms.txt, .md, /.well-known/*).
 *  - Everything else passes through to the origin unchanged.
 *
 *  - /.well-known/search?q= → search for agents in Markdown (search.js) over the index generated at build time.
 *  - /a2a and /.well-known/agent-card.json → A2A (a2a.js): the same instructions via Agent2Agent.
 *  - /mcp → MCP server (Streamable HTTP) with the site tools defined in site.js (the same as WebMCP).
 *  - /admin → private dashboard over the agent log (admin.js), Basic auth with the ADMIN_PASSWORD secret.
 *  - Log: every request (except static assets) is classified — agent, crawler or person — and
 *    written to Analytics Engine (agents.js). Observation only: no blocking.
 *  - Optional identification (oauth.js): OAuth 2.1 + auth.md "anonymous". Whoever sends a valid token is
 *    logged under its name; whoever doesn't is accepted all the same. Never 401.
 *
 * Configuration in wrangler.toml → [vars] BASE, LINKS (lines "url; rel=...").
 */
import { classify, logEvent, resourceOf } from "./agents.js";
import { handleA2A } from "./a2a.js";
import { handleMcp } from "./mcp.js";
import { handleAdmin } from "./admin.js";
import { handleGallery } from "./gallery.js";
import { handleSearch } from "./search.js";
import { handleOAuth, identify } from "./oauth.js";
import { site } from "./site.js";

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return handleAdmin(req, url, env, new URL(env.BASE || url.origin).host); // not logged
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
      if (g) return log(g[0], "gallery", g[1]);
    }

    if (url.pathname === "/.well-known/search") {
      const [res, q] = await handleSearch(req, url, { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o) }, site.info.title);
      return log(res, "search", q);
    }

    if (url.pathname === "/a2a" || url.pathname === "/.well-known/agent-card.json" || url.pathname === "/.well-known/agent.json") {
      const [res, detail] = await handleA2A(req, site, { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o) });
      return log(res, url.pathname === "/a2a" ? "a2a" : "catalog", detail);
    }

    if (url.pathname === "/mcp" || url.pathname === "/mcp/") {
      const calls = [], t0 = Date.now();
      const ctx = { base: env.BASE || url.origin, fetch: (u, o) => fetch(u, o), onCall: (c) => calls.push(c) };
      const res = await handleMcp(req, site, ctx);
      return log(res, "mcp", calls.join(" ") || req.method, { mcpClient: ctx.client, ms: Date.now() - t0, errors: ctx.errors });
    }
    const [resource, detail] = resourceOf(url, req);
    const accept = req.headers.get("Accept") || "";

    if ((req.method === "GET" || req.method === "HEAD") && wantsMarkdown(accept) && !hasExtension(url.pathname)) {
      const md = await fetchMarkdown(req, url);
      if (md) return log(md, "markdown", url.pathname);
    }

    const res = await fetch(req);
    const type = res.headers.get("Content-Type") || "";
    const headers = new Headers(res.headers);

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

/** Correct Content-Type for agent files (GitHub Pages would serve them as octet-stream or text/plain). */
export function agentType(path) {
  if (path === "/.well-known/api-catalog") return "application/linkset+json";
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
  const res = await fetch(new Request(mdUrl, { method: req.method, headers: { "User-Agent": req.headers.get("User-Agent") || "" } }));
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
