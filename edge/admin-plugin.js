/**
 * Claude plugin usage (claude.ai/directory/manage/plugins/<id>?tab=usage) → D1 "plugin-stats" (binding PLUGIN_DB).
 * claude.ai has no API for these numbers: a Cowork routine on the owner's PC reads the Usage tab in Chrome
 * (Claude in Chrome, already logged in) and sends them here. Nothing on this server logs in to claude.ai.
 *
 *   POST /admin/plugin-stats          JSON, header "Authorization: Bearer <PLUGIN_STATS_TOKEN>"
 *     { "captured_at": "2026-12-16T09:00:00Z",           optional, default now
 *       "metrics": [ { "metric": "installs", "value": 42, "day": "2026-12-15" } ],   day optional, default = captured day
 *       "raw": "text of the page", "source": "cowork" }  optional, kept as a snapshot for re-parsing
 *   GET  /admin/plugin-stats/ingest   form (token + JSON) for when a shell is not available: same-origin POST.
 *
 * (day, metric) is the key: a new reading of the same day overwrites the old one.
 * Schema: plugin_usage(day, metric, value, captured_at) PK(day, metric); plugin_snapshots(id, captured_at, source, raw).
 * Secret: PLUGIN_STATS_TOKEN (write-only for these stats; separate from ADMIN_PASSWORD).
 */

const MAX_METRICS = 500, MAX_RAW = 200_000;
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

/** Normalized metric name: "Weekly active users" → "weekly_active_users". */
export const metricName = (s) => String(s || "").trim().toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);

export async function handlePluginStats(req, url, env) {
  if (!env.PLUGIN_DB) return json({ error: "PLUGIN_DB binding missing" }, 503);
  if (!env.PLUGIN_STATS_TOKEN) return json({ error: "Set the PLUGIN_STATS_TOKEN secret." }, 503);
  const form = url.pathname === "/admin/plugin-stats/ingest";
  if (form && req.method === "GET") return page();
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  let body, token;
  try {
    if (form) {
      const f = await req.formData();
      token = String(f.get("token") || "");
      body = JSON.parse(String(f.get("payload") || "{}"));
    } else {
      token = (/^Bearer\s+(.+)$/i.exec(req.headers.get("Authorization") || "") || [])[1] || "";
      body = await req.json();
    }
  } catch {
    return form ? page("Invalid JSON.") : json({ error: "Invalid JSON" }, 400);
  }
  if (!(await same(token, env.PLUGIN_STATS_TOKEN))) return form ? page("Wrong token.") : json({ error: "Unauthorized" }, 401);

  let result;
  try { result = await save(env.PLUGIN_DB, body); } catch (e) { return form ? page(e.message) : json({ error: e.message }, 400); }
  return form ? page(`Saved ${result.saved} values (${result.days.join(", ") || "—"}).`, true) : json({ ok: true, ...result });
}

async function save(db, body) {
  const at = body.captured_at && !isNaN(new Date(body.captured_at)) ? new Date(body.captured_at).toISOString() : new Date().toISOString();
  const today = at.slice(0, 10);
  const list = Array.isArray(body.metrics) ? body.metrics : [];
  if (!list.length && !body.raw) throw new Error("Nothing to save: send metrics and/or raw.");
  if (list.length > MAX_METRICS) throw new Error(`At most ${MAX_METRICS} metrics per request.`);
  const rows = [];
  for (const m of list) {
    const metric = metricName(m.metric), value = Number(String(m.value ?? "").replace(/[,\s]/g, ""));
    const day = /^\d{4}-\d{2}-\d{2}$/.test(m.day || "") ? m.day : today;
    if (!metric || !Number.isFinite(value)) throw new Error(`Invalid metric: ${JSON.stringify(m).slice(0, 120)}`);
    rows.push([day, metric, value]);
  }
  const stmts = rows.map(([day, metric, value]) => db.prepare(
    "INSERT INTO plugin_usage (day, metric, value, captured_at) VALUES (?1, ?2, ?3, ?4) " +
    "ON CONFLICT (day, metric) DO UPDATE SET value = excluded.value, captured_at = excluded.captured_at").bind(day, metric, value, at));
  if (body.raw) stmts.push(db.prepare("INSERT INTO plugin_snapshots (captured_at, source, raw) VALUES (?1, ?2, ?3)")
    .bind(at, String(body.source || "").slice(0, 40), String(body.raw).slice(0, MAX_RAW)));
  if (stmts.length) await db.batch(stmts);
  return { saved: rows.length, days: [...new Set(rows.map((r) => r[0]))].sort(), raw: Boolean(body.raw) };
}

async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(String(s)))));
  return crypto.subtle.timingSafeEqual(x, y);
}

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...headers, "Content-Type": "application/json" } });
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function page(msg = "", ok = false) {
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Plugin usage — ingest</title>
<style>body{font:14px/1.45 system-ui,sans-serif;max-width:720px;margin:24px auto;padding:0 16px}textarea,input{width:100%;font:13px monospace;padding:6px;box-sizing:border-box}
button{margin-top:10px;padding:6px 14px}.ok{color:#2b8a3e}.err{color:#d4380d}</style></head><body>
<h1>Plugin usage — ingest</h1>${msg ? `<p id="result" class="${ok ? "ok" : "err"}">${esc(msg)}</p>` : ""}
<form method="post"><label>Token<input type="password" name="token" id="token" autocomplete="off" required></label>
<label>Payload (JSON)<textarea name="payload" id="payload" rows="14" required>{"metrics":[{"metric":"installs","value":0}],"raw":"","source":"manual"}</textarea></label>
<button id="save">Save</button></form><p><a href="/admin?tab=plugin">Dashboard</a></p></body></html>`,
  { status: ok || !msg ? 200 : 400, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}
