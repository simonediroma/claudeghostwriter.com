/**
 * /admin → private dashboard over the agent log (Analytics Engine "agent_activity", schema in agents.js).
 * HTTP Basic auth (any username, password = ADMIN_PASSWORD secret). Server-rendered HTML, no JS.
 *
 * Secrets (npx wrangler secret put <NAME>):
 *   ADMIN_PASSWORD      dashboard password. Without it /admin responds 503.
 *   CF_ACCOUNT_ID       Cloudflare account id.
 *   CF_ANALYTICS_TOKEN  API token with "Account Analytics: Read".
 * Query string: ?days=7 (1–90).
 */
const DATASET = "agent_activity";

export async function handleAdmin(req, url, env, host) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!env.ADMIN_PASSWORD) return new Response("Admin disabled: set the ADMIN_PASSWORD secret.", { status: 503, headers });
  if (!(await authorized(req, env.ADMIN_PASSWORD))) {
    return new Response("Authentication required", { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="admin", charset="UTF-8"' } });
  }
  const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get("days"), 10) || 7));
  if (!env.CF_ACCOUNT_ID || !env.CF_ANALYTICS_TOKEN) {
    return html(page(host, days, `<p class="warn">Set the CF_ACCOUNT_ID and CF_ANALYTICS_TOKEN secrets to read the data.</p>`), headers);
  }
  const where = `timestamp > NOW() - INTERVAL '${days}' DAY AND blob1 = '${host.replace(/'/g, "")}'`;
  const q = (select, extra = "", group = "", order = "hits DESC", limit = 30) =>
    sql(env, `SELECT ${select}, SUM(_sample_interval) AS hits FROM ${DATASET} WHERE ${where} ${extra} ` +
      `${group ? "GROUP BY " + group : ""} ORDER BY ${order} LIMIT ${limit}`);
  const avg = "ROUND(SUM(double4 * _sample_interval) / SUM(_sample_interval)) AS avg_ms";
  const errs = "SUM(double5 * _sample_interval) AS errors";

  try {
    const [totals, daily, clients, tools, mcpAgents, who, sources, reads, skillRows] = await Promise.all([
      q(`SUM(IF(blob2 = 'human', _sample_interval, 0)) AS humans, SUM(IF(blob2 = 'agent', _sample_interval, 0)) AS agents, ` +
        `SUM(IF(blob2 = 'crawler', _sample_interval, 0)) AS crawlers, SUM(IF(blob5 = 'mcp', _sample_interval, 0)) AS mcp, ` +
        `SUM(IF(blob5 = 'mcp', double5 * _sample_interval, 0.0)) AS mcp_errors`, "", "", "hits DESC", 1),
      q("toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day, SUM(IF(blob5 = 'mcp', _sample_interval, 0)) AS mcp", "", "day", "day ASC", 90),
      q(`blob13 AS client, ${errs}, ${avg}`, "AND blob5 = 'mcp' AND blob13 != ''", "client"),
      q(`blob7 AS calls, ${errs}, ${avg}`, "AND blob5 = 'mcp' AND blob7 LIKE 'tools/call%'", "calls"),
      q("blob3 AS agent, blob7 AS calls", "AND blob5 = 'mcp'", "agent, calls"),
      q("blob2 AS kind, blob3 AS agent, blob4 AS operator", "", "kind, agent, operator"),
      q("blob12 AS src, blob2 AS kind", "AND blob12 != ''", "src, kind"),
      q("blob5 AS resource, blob7 AS detail", "AND blob2 != 'human' AND blob5 IN ('welcome', 'instruction', 'catalog', 'llms', 'markdown', 'file', 'search')", "resource, detail"),
      q("blob5 AS resource, blob7 AS detail", "AND (blob5 = 'instruction' OR (blob5 = 'mcp' AND (blob7 LIKE '%prompts/get:%' OR blob7 LIKE '%resources/read:%' OR blob7 LIKE '%tools/call:read_instruction:%')))",
        "resource, detail", "hits DESC", 1000),
    ]);
    const t = totals[0] || {};
    const body = `
<div class="tiles">
  ${tile("Requests", t.hits)}${tile("People", t.humans)}${tile("Agents", t.agents)}${tile("Crawlers", t.crawlers)}
  ${tile("MCP requests", t.mcp)}${tile("MCP errors", t.mcp_errors, Number(t.mcp_errors) > 0)}
</div>
${section("Per day", table(daily.map((r) => ({ ...r, day: String(r.day).slice(0, 10) })), ["day", "hits", "mcp"], "hits"))}
${section("Skills requested (web + MCP)", table(skills(skillRows), ["skill", "web", "mcp_prompt", "mcp_resource", "mcp_tool", "hits"], "hits"))}
${section("MCP clients", table(clients, ["client", "hits", "errors", "avg_ms"], "hits"))}
${section("MCP tools", table(tools, ["calls", "hits", "errors", "avg_ms"], "hits"))}
${section("MCP calls by agent", table(mcpAgents, ["agent", "calls", "hits"], "hits"))}
${section("Who arrives", table(who, ["kind", "agent", "operator", "hits"], "hits"))}
${section("Where they come from", table(sources, ["src", "kind", "hits"], "hits"))}
${section("What agents read", table(reads, ["resource", "detail", "hits"], "hits"))}`;
    return html(page(host, days, body), headers);
  } catch (e) {
    return html(page(host, days, `<p class="warn">Analytics query failed: ${esc(e.message)}</p>`), headers, 502);
  }
}

/** Sums skill requests per skill across the channels: web page, MCP prompt, MCP resource, read_instruction tool. */
function skills(rows) {
  const by = {};
  const add = (name, col, n) => {
    const r = (by[name] ||= { skill: name, web: 0, mcp_prompt: 0, mcp_resource: 0, mcp_tool: 0, hits: 0 });
    r[col] += n; r.hits += n;
  };
  for (const { resource, detail, hits } of rows) {
    const n = Number(hits) || 0;
    if (resource === "instruction") { add(detail || "(index)", "web", n); continue; }
    for (const c of String(detail).split(" ")) {
      let m;
      if ((m = /^prompts\/get:(.+)$/.exec(c))) add(m[1], "mcp_prompt", n);
      else if ((m = /^resources\/read:(.+)$/.exec(c))) add(m[1], "mcp_resource", n);
      else if ((m = /^tools\/call:read_instruction:(.+)$/.exec(c))) add(m[1], "mcp_tool", n);
    }
  }
  return Object.values(by).sort((a, b) => b.hits - a.hits);
}

async function authorized(req, password) {
  const m = /^Basic\s+(.+)$/i.exec(req.headers.get("Authorization") || "");
  if (!m) return false;
  let given;
  try { given = atob(m[1]).split(":").slice(1).join(":"); } catch { return false; }
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, password].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  return crypto.subtle.timingSafeEqual(a, b);
}

async function sql(env, query) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/analytics_engine/sql`,
    { method: "POST", body: query, headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}` } });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return (await r.json()).data || [];
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => Number(n || 0).toLocaleString("en-US");
const tile = (label, n, alert = false) => `<div class="tile${alert ? " alert" : ""}"><span>${esc(label)}</span><b>${num(n)}</b></div>`;
const section = (title, inner) => `<section><h2>${esc(title)}</h2>${inner}</section>`;

/** Table with an inline bar on the `bar` column. */
function table(rows, cols, bar) {
  if (!rows.length) return `<p class="empty">No data</p>`;
  const max = Math.max(...rows.map((r) => Number(r[bar]) || 0), 1);
  const cell = (r, c) => {
    const v = r[c];
    if (c === bar) return `<td class="n"><span class="bar" style="width:${Math.round((Number(v) || 0) / max * 100)}%"></span>${num(v)}</td>`;
    if (typeof v === "number" || /^\d+(\.\d+)?$/.test(String(v))) return `<td class="n">${num(v)}</td>`;
    return `<td>${esc(v) || "<i>—</i>"}</td>`;
  };
  return `<table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
    rows.map((r) => `<tr>${cols.map((c) => cell(r, c)).join("")}</tr>`).join("") + `</tbody></table>`;
}

function page(host, days, body) {
  const links = [1, 7, 30, 90].map((d) => d === days ? `<b>${d}d</b>` : `<a href="?days=${d}">${d}d</a>`).join(" · ");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Admin — ${esc(host)}</title><style>
:root{color-scheme:light dark;--fg:#1d1d1f;--mut:#6e6e73;--bg:#fafaf9;--card:#fff;--line:#e5e5e3;--acc:#5b6cff;--bad:#d4380d}
@media(prefers-color-scheme:dark){:root{--fg:#ececec;--mut:#9a9a9f;--bg:#161617;--card:#1f1f21;--line:#2e2e31;--acc:#8b97ff;--bad:#ff7a45}}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:1100px;margin:0 auto;padding:24px 16px 64px}header{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px}
h1{font-size:20px;margin:0}h2{font-size:15px;margin:0 0 10px}a{color:var(--acc)}.mut{color:var(--mut)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:20px 0}
.tile{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px}.tile span{display:block;color:var(--mut);font-size:12px}
.tile b{font-size:24px;font-variant-numeric:tabular-nums}.tile.alert b{color:var(--bad)}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px;margin-top:16px;overflow-x:auto}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
th{color:var(--mut);font-weight:500;font-size:12px}td.n{text-align:right;font-variant-numeric:tabular-nums;position:relative;min-width:110px}
.bar{position:absolute;left:0;top:4px;bottom:4px;background:var(--acc);opacity:.15;border-radius:3px}
.empty{color:var(--mut);margin:0}.warn{color:var(--bad)}
</style></head><body><main><header><h1>Agent activity — ${esc(host)}</h1><span class="mut">${links}</span></header>${body}</main></body></html>`;
}

function html(s, headers, status = 200) {
  return new Response(s, { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}
