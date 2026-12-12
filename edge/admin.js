/**
 * /admin → private dashboard, four tabs (data sources in admin-sources.js):
 *   web      Cloudflare Web Analytics (real visitors)       traffic  Cloudflare zone traffic (all requests)
 *   search   Google Search Console                          agents   agent log + MCP telemetry (Analytics Engine)
 * HTTP Basic auth (any username, password = ADMIN_PASSWORD secret). Server-rendered HTML, no JS.
 *
 * Secrets (Cloudflare dashboard → Worker → Settings → Variables and Secrets, type Secret):
 *   ADMIN_PASSWORD       dashboard password. Without it /admin responds 503.
 *   CF_ACCOUNT_ID        Cloudflare account id.
 *   CF_ANALYTICS_TOKEN   API token: "Account Analytics: Read" + "Zone Analytics: Read".
 *   GSC_SERVICE_ACCOUNT  Google service account JSON key, added as a user of the Search Console property.
 * Vars (wrangler.toml): CF_ZONE_ID, CF_WEB_ANALYTICS_SITE_TAG, GSC_SITE.
 * Query string: ?tab=web|traffic|search|agents&days=7 (1–90).
 */
import * as sources from "./admin-sources.js";

const TABS = { web: "Web visitors", traffic: "Cloudflare traffic", search: "Search Console", agents: "Agents & MCP" };

export async function handleAdmin(req, url, env, host) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!env.ADMIN_PASSWORD) return new Response("Admin disabled: set the ADMIN_PASSWORD secret.", { status: 503, headers });
  if (!(await authorized(req, env.ADMIN_PASSWORD))) {
    return new Response("Authentication required", { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="admin", charset="UTF-8"' } });
  }
  const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get("days"), 10) || 7));
  const tab = TABS[url.searchParams.get("tab")] ? url.searchParams.get("tab") : "web";
  let body;
  if (tab !== "search" && (!env.CF_ACCOUNT_ID || !env.CF_ANALYTICS_TOKEN)) {
    body = `<p class="warn">Set the CF_ACCOUNT_ID and CF_ANALYTICS_TOKEN secrets to read the data.</p>`;
  } else {
    try {
      const d = await (tab === "agents" ? sources.agents(env, host, days) : sources[tab](env, days));
      body = `<div class="tiles">${d.tiles.map(([l, v, alert]) => tile(l, v, alert)).join("")}</div>` +
        d.sections.map(([title, rows, cols, bar, note]) => section(title, table(rows, cols, bar), note)).join("");
    } catch (e) {
      body = `<p class="warn">${esc(e.message)}</p>`;
    }
  }
  return html(page(host, tab, days, body), headers);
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

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
const isNum = (v) => typeof v === "number" || /^\d+(\.\d+)?$/.test(String(v));
const show = (v) => isNum(v) ? num(v) : esc(v);
const tile = (label, v, alert = false) => `<div class="tile${alert ? " alert" : ""}"><span>${esc(label)}</span><b>${show(v)}</b></div>`;
const section = (title, inner, note = "") => `<section><h2>${esc(title)}${note ? ` <small class="mut">${esc(note)}</small>` : ""}</h2>${inner}</section>`;

/** Table with an inline bar on the `bar` column. */
function table(rows, cols, bar) {
  if (!rows.length) return `<p class="empty">No data</p>`;
  const max = Math.max(...rows.map((r) => Number(r[bar]) || 0), 1);
  const cell = (r, c) => {
    const v = r[c];
    if (c === bar) return `<td class="n"><span class="bar" style="width:${Math.round((Number(v) || 0) / max * 100)}%"></span>${num(v)}</td>`;
    if (isNum(v) || /^\d+(\.\d+)?%$/.test(String(v))) return `<td class="n">${show(v)}</td>`;
    return `<td>${esc(v) || "<i>—</i>"}</td>`;
  };
  return `<table><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>` +
    rows.map((r) => `<tr>${cols.map((c) => cell(r, c)).join("")}</tr>`).join("") + `</tbody></table>`;
}

function page(host, tab, days, body) {
  const links = [1, 7, 30, 90].map((d) => d === days ? `<b>${d}d</b>` : `<a href="?tab=${tab}&days=${d}">${d}d</a>`).join(" · ");
  const nav = Object.entries(TABS).map(([k, l]) => k === tab ? `<b>${l}</b>` : `<a href="?tab=${k}&days=${days}">${l}</a>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${TABS[tab]} — Admin — ${esc(host)}</title><style>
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
.empty{color:var(--mut);margin:0}.warn{color:var(--bad)}h2 small{font-weight:400;font-size:12px}
nav{display:flex;gap:4px;flex-wrap:wrap;margin-top:16px}nav a,nav b{padding:6px 12px;border-radius:8px;text-decoration:none}
nav b{background:var(--card);border:1px solid var(--line)}
</style></head><body><main><header><h1>${esc(host)} — admin</h1><span class="mut">${links}</span></header><nav>${nav}</nav>${body}</main></body></html>`;
}

function html(s, headers, status = 200) {
  return new Response(s, { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}
