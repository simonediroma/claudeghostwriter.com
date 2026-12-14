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
 *   Search Console, either your Google account (preferred: admin-google.js) —
 *     GSC_OAUTH_CLIENT_ID, GSC_OAUTH_CLIENT_SECRET, then GSC_REFRESH_TOKEN from /admin/google/connect —
 *   or GSC_SERVICE_ACCOUNT: service account JSON key, added as a user of the Search Console property.
 * Vars (wrangler.toml): CF_ZONE_ID, CF_WEB_ANALYTICS_SITE_TAG, GSC_SITE.
 * Query string: ?tab=web|traffic|search|agents&from=YYYY-MM-DD&to=YYYY-MM-DD&gran=day|week|month
 *   (default: the last 28 days up to today, daily; at most 16 months back).
 */
import * as sources from "./admin-sources.js";
import { handleGoogle, oauthConfigured } from "./admin-google.js";

const TABS = { web: "Web visitors", traffic: "Cloudflare traffic", search: "Search Console", agents: "Agents & MCP" };

export async function handleAdmin(req, url, env, host) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!env.ADMIN_PASSWORD) return new Response("Admin disabled: set the ADMIN_PASSWORD secret.", { status: 503, headers });
  if (!(await authorized(req, env.ADMIN_PASSWORD))) {
    return new Response("Authentication required", { status: 401, headers: { ...headers, "WWW-Authenticate": 'Basic realm="admin", charset="UTF-8"' } });
  }
  const range = parseRange(url.searchParams, host);
  const google = await handleGoogle(req, url, env, (b) => page(host, "search", range, b));
  if (google) return google;
  const tab = TABS[url.searchParams.get("tab")] ? url.searchParams.get("tab") : "web";
  let body;
  if (tab === "search" && !env.GSC_REFRESH_TOKEN && !env.GSC_SERVICE_ACCOUNT) {
    body = oauthConfigured(env)
      ? `<section><h2>Connect your Google account</h2><p>Read-only access to Search Console, asked once.</p>
<p><a class="btn" href="/admin/google/connect">Connect Google account</a></p></section>`
      : `<p class="warn">Set the GSC_OAUTH_CLIENT_ID and GSC_OAUTH_CLIENT_SECRET secrets, then come back here to connect your Google account.</p>`;
  } else if (tab !== "search" && (!env.CF_ACCOUNT_ID || !env.CF_ANALYTICS_TOKEN)) {
    body = `<p class="warn">Set the CF_ACCOUNT_ID and CF_ANALYTICS_TOKEN secrets to read the data.</p>`;
  } else {
    try {
      const d = await sources[tab](env, range);
      body = `<div class="tiles">${d.tiles.map(([l, v, alert]) => tile(l, v, alert)).join("")}</div>` +
        d.sections.map(([title, rows, cols, bar, note]) => section(title, table(rows, cols, bar), note)).join("");
    } catch (e) {
      body = `<p class="warn">${esc(e.message)}</p>` +
        (tab === "search" && oauthConfigured(env) ? `<p><a class="btn" href="/admin/google/connect">Reconnect Google account</a></p>` : "");
    }
  }
  return html(page(host, tab, range, body), headers);
}

const GRANS = { day: "Daily", week: "Weekly", month: "Monthly" };
const DAY = 864e5;
const ymd = (d) => d.toISOString().slice(0, 10);

/** from/to (inclusive) and granularity from the query string. Default: last 28 days, daily. Clamped to 16 months. */
function parseRange(p, host) {
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s + "T00:00:00Z"));
  const today = ymd(new Date()), min = ymd(new Date(Date.now() - 486 * DAY));
  let to = ok(p.get("to")) ? p.get("to") : today;
  let from = ok(p.get("from")) ? p.get("from") : ymd(new Date(new Date(to + "T00:00:00Z").getTime() - 27 * DAY));
  if (to > today) to = today;
  if (from < min) from = min;
  if (from > to) [from, to] = [to, from];
  return { from, to, gran: GRANS[p.get("gran")] ? p.get("gran") : "day", host };
}

/** Preset ranges ending today. */
function presets(r, tab) {
  const today = ymd(new Date());
  const ago = (n) => ymd(new Date(Date.now() - (n - 1) * DAY));
  const list = [["7d", ago(7)], ["28d", ago(28)], ["90d", ago(90)], ["6m", ago(182)], ["12m", ago(365)]];
  return list.map(([l, from]) => r.from === from && r.to === today ? `<b>${l}</b>`
    : `<a href="${qs({ tab, from, to: today, gran: r.gran })}">${l}</a>`).join(" · ");
}
const qs = (o) => "?" + new URLSearchParams(o).toString();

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

function page(host, tab, r, body) {
  const nav = Object.entries(TABS).map(([k, l]) => k === tab ? `<b>${l}</b>`
    : `<a href="${qs({ tab: k, from: r.from, to: r.to, gran: r.gran })}">${l}</a>`).join("");
  const form = `<form method="get"><input type="hidden" name="tab" value="${tab}">
<label>From <input type="date" name="from" value="${r.from}" max="${ymd(new Date())}"></label>
<label>To <input type="date" name="to" value="${r.to}" max="${ymd(new Date())}"></label>
<label>Points <select name="gran">${Object.entries(GRANS).map(([k, l]) => `<option value="${k}"${k === r.gran ? " selected" : ""}>${l}</option>`).join("")}</select></label>
<button>Apply</button><span class="mut">${presets(r, tab)}</span></form>`;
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
form{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px;font-size:13px}
input,select,button{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:4px 8px}
button,.btn{background:var(--acc);border:1px solid var(--acc);color:#fff;cursor:pointer;border-radius:6px;padding:6px 12px;text-decoration:none}
.empty{color:var(--mut);margin:0}.warn{color:var(--bad)}h2 small{font-weight:400;font-size:12px}
nav{display:flex;gap:4px;flex-wrap:wrap;margin-top:16px}nav a,nav b{padding:6px 12px;border-radius:8px;text-decoration:none}
nav b{background:var(--card);border:1px solid var(--line)}
</style></head><body><main><header><h1>${esc(host)} — admin</h1><span class="mut">${r.from} → ${r.to}</span></header><nav>${nav}</nav>${form}${body}</main></body></html>`;
}

function html(s, headers, status = 200) {
  return new Response(s, { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}
