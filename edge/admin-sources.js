/**
 * Data sources of the /admin dashboard (admin.js). Each function gets the range r = { from, to, gran, host }
 * (from/to: "YYYY-MM-DD", inclusive; gran: "day" | "week" | "month") and returns { tiles, sections }:
 * tiles = [[label, value, alert?]], sections = [[title, rows, cols, barColumn, note?]].
 *
 *  agents   Workers Analytics Engine "agent_activity" (SQL API; schema in agents.js; ~3 months retention)
 *  web      Cloudflare Web Analytics (RUM, real browsers) — GraphQL, at most ~13 weeks per query (longer ranges
 *           are split into chunks and merged) and ~6 months of retention (older days show as 0, with a note)
 *  traffic  Cloudflare zone HTTP traffic (every request, bots included) — GraphQL httpRequests1dGroups +
 *           httpRequestsAdaptiveGroups (top paths/errors/user agents: last 7 days of the range at most on the
 *           Free plan; referrers are not available there, they are in "web")
 *  search   Google Search Console — searchAnalytics.query with your Google account (OAuth, admin-google.js)
 *           or a service account (JWT RS256)
 *  kdp      KDP Ready Pack API (repo ghost-writer-kdp-api): D1 aggregates through its Stats entrypoint
 *
 * Every trend is filled day by day (missing days = 0, days before the source's first data = null), then bucketed
 * by `gran` (week = ISO week from Monday).
 */
import { userToken } from "./admin-google.js";
import { isMonitor } from "./agents.js";
import { submissionOutcomes } from "./gallery.js";

const CF = "https://api.cloudflare.com/client/v4";
const DAY = 864e5;

// ---------- Dates and trends ----------

const d0 = (s) => new Date(s + "T00:00:00Z");
const ymd = (d) => d.toISOString().slice(0, 10);
const iso = (d) => d.toISOString().replace(/\.\d+Z$/, "Z");
const nextDay = (s) => ymd(new Date(d0(s).getTime() + DAY));
const days = (r) => Math.round((d0(r.to) - d0(r.from)) / DAY) + 1;

/** Start of the bucket a day falls in. */
function bucket(day, gran) {
  if (gran === "month") return day.slice(0, 7);
  if (gran === "week") {
    const d = d0(day);
    return ymd(new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY));
  }
  return day;
}
const label = { day: "day", week: "week (from Monday)", month: "month" };

/**
 * Trend rows: one per bucket of the range, zeros where there is no data.
 * rows: [{day: "YYYY-MM-DD", ...metrics}]; sum: metrics added up; derive(row): computed columns after summing.
 */
function trend(rows, r, sum, derive = (x) => x) {
  const by = new Map();
  for (let t = d0(r.from).getTime(); t <= d0(r.to).getTime(); t += DAY) {
    const k = bucket(ymd(new Date(t)), r.gran);
    if (!by.has(k)) by.set(k, Object.fromEntries([[label[r.gran], k], ...sum.map((m) => [m, 0])]));
  }
  for (const row of rows) {
    const b = by.get(bucket(String(row.day).slice(0, 10), r.gran));
    if (b) for (const m of sum) b[m] += Number(row[m]) || 0;
  }
  // Buckets before the source's first day of data are "no data" (null), not zero: charts leave a gap.
  const first = rows.map((x) => String(x.day).slice(0, 10)).sort()[0];
  const start = first ? bucket(first, r.gran) : null;
  return [...by.values()].map((b) => {
    if (start && b[label[r.gran]] < start) for (const m of sum) b[m] = null;
    return derive(b);
  });
}
const trendTitle = (r) => `Trend (${r.gran === "day" ? "daily" : r.gran === "week" ? "weekly" : "monthly"})`;

// ---------- Agents & MCP (Analytics Engine) ----------

/** A real MCP call: a tool (not a probe like __mcpcheckup_probe__), a prompt, a resource or a skill read. */
const USE = /^(tools\/call:(?!_)|prompts\/get:|resources\/read:|skills\/get:)/;
const isUse = (detail) => String(detail).split(" ").some((c) => USE.test(c));
const usage = (calls) => String(calls).split(" ").filter((c) => USE.test(c)).join(" ");

export async function agents(env, r) {
  const where = `timestamp >= toDateTime('${r.from} 00:00:00') AND timestamp < toDateTime('${nextDay(r.to)} 00:00:00') ` +
    `AND blob1 = '${r.host.replace(/'/g, "")}'`;
  const q = (select, extra = "", group = "", order = "hits DESC", limit = 30) =>
    sql(env, `SELECT ${select}, SUM(_sample_interval) AS hits FROM agent_activity WHERE ${where} ${extra} ` +
      `${group ? "GROUP BY " + group : ""} ORDER BY ${order} LIMIT ${limit}`);
  const avg = "ROUND(SUM(double4 * _sample_interval) / SUM(_sample_interval)) AS avg_ms";
  const errs = "SUM(double5 * _sample_interval) AS errors";
  const kinds = `SUM(IF(blob2 = 'human', _sample_interval, 0)) AS browser_like, SUM(IF(blob2 = 'agent', _sample_interval, 0)) AS agents, ` +
    `SUM(IF(blob2 = 'crawler', _sample_interval, 0)) AS crawlers, SUM(IF(blob2 = 'monitor', _sample_interval, 0)) AS monitors, ` +
    `SUM(IF(blob5 = 'mcp', _sample_interval, 0)) AS mcp, SUM(IF(blob5 = 'mcp', double5 * _sample_interval, 0.0)) AS mcp_errors`;
  const [totals, daily, mcpRows, clients, tools, who, sources, reads, skillRows, galleryRows, reasonSums, reasonSeen, reasonRows] = await Promise.all([
    q(kinds, "", "", "hits DESC", 1),
    q(`toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day, ${kinds}`, "", "day", "day ASC", 500),
    // Every MCP call with who made it: "real use" is computed here (no regex in Analytics Engine SQL).
    q("toStartOfInterval(timestamp, INTERVAL '1' DAY) AS day, blob2 AS kind, blob3 AS agent, blob13 AS client, blob7 AS calls",
      "AND blob5 = 'mcp'", "day, kind, agent, client, calls", "hits DESC", 10000),
    q(`blob13 AS client, ${errs}, ${avg}`, "AND blob5 = 'mcp' AND blob13 != ''", "client", "hits DESC", 60),
    q(`blob7 AS calls, ${errs}, ${avg}`, "AND blob5 = 'mcp' AND blob7 LIKE 'tools/call%'", "calls"),
    q("blob2 AS kind, blob3 AS agent, blob4 AS operator", "", "kind, agent, operator"),
    q("blob12 AS src, blob2 AS kind", "AND blob12 != ''", "src, kind"),
    q("blob5 AS resource, blob7 AS detail", "AND blob2 NOT IN ('human', 'monitor') AND blob5 IN ('welcome', 'instruction', 'catalog', 'llms', 'markdown', 'file', 'search')", "resource, detail"),
    q("blob5 AS resource, blob7 AS detail, blob13 AS client", "AND blob2 != 'monitor' AND (blob5 IN ('instruction', 'welcome') OR (blob5 = 'mcp' AND (blob7 LIKE '%prompts/get:%' OR blob7 LIKE '%resources/read:%' OR blob7 LIKE '%skills/get:%' OR blob7 LIKE '%tools/call:read_instruction:%')))",
      "resource, detail, client", "hits DESC", 1000),
    q("blob7 AS detail", "AND blob2 != 'monitor' AND blob5 = 'gallery'", "detail", "hits DESC", 500),
    q("blob14 AS found_via, blob15 AS goal", "AND blob2 != 'monitor' AND blob5 = 'visit-reason'", "found_via, goal"),
    q("blob16 AS seen_in", "AND blob2 != 'monitor' AND blob5 = 'visit-reason' AND blob6 NOT LIKE '/agent/gallery/%'", "seen_in"),
    q("timestamp, blob3 AS agent, blob13 AS client, blob14 AS found_via, blob15 AS goal, blob16 AS seen_in, blob7 AS reason, blob6 AS path",
      "AND blob2 != 'monitor' AND blob5 = 'visit-reason'", "timestamp, agent, client, found_via, goal, seen_in, reason, path", "timestamp DESC", 50),
  ]);
  // Monitors: logged as such from 2026-12-15; before that, recognised by MCP client name where there is one.
  const monitor = (x) => x.kind === "monitor" || isMonitor(x.client);
  const useDay = {}, useBy = {};
  let use = 0, monitorMcp = 0;
  for (const x of mcpRows) {
    const n = Number(x.hits) || 0, day = String(x.day).slice(0, 10);
    if (monitor(x)) { monitorMcp += n; continue; }
    if (!isUse(x.calls)) continue;
    use += n; useDay[day] = (useDay[day] || 0) + n;
    const k = `${x.client || "(no clientInfo)"}\t${x.agent}\t${usage(x.calls)}`;
    useBy[k] = (useBy[k] || 0) + n;
  }
  const dailyRows = daily.map((d) => ({ ...d, mcp_real_use: useDay[String(d.day).slice(0, 10)] || 0 }));
  const useRows = Object.entries(useBy).map(([k, hits]) => { const [client, agent, calls] = k.split("\t"); return { client, agent, calls, hits }; })
    .sort((a, b) => b.hits - a.hits).slice(0, 40);
  const filed = [...new Set(galleryRows.map((x) => (/^submitted #(\d+)/.exec(x.detail) || [])[1]).filter(Boolean))];
  const outcomes = await submissionOutcomes(env, filed).catch(() => null);
  const catalog = await skillNames(env).catch(() => null);
  const { table: skillTable, unknown } = skills(skillRows.filter((x) => !isMonitor(x.client)), catalog);
  const skillNote = "monitors excluded" + (!catalog ? "; catalog unavailable: names not checked"
    : unknown.length ? `; not in the catalog: ${unknown.slice(0, 15).join(", ")}${unknown.length > 15 ? "…" : ""}` : "");
  const t = totals[0] || {};
  const metrics = ["hits", "browser_like", "agents", "crawlers", "monitors", "mcp", "mcp_real_use", "mcp_errors"];
  return {
    tiles: [["Requests", t.hits], ["Agents", t.agents], ["Monitors", Number(t.monitors || 0) + 0], ["MCP requests", t.mcp],
      ["MCP real use", use], ["MCP errors", t.mcp_errors, Number(t.mcp_errors) > 0], ["Browser-like (unverified)", t.browser_like]],
    sections: [
      [trendTitle(r), trend(dailyRows, r, metrics), [label[r.gran], ...metrics], "hits",
        "agent log from 2026-12-03; monitors as a kind from 2026-12-15; browser_like = Mozilla user agents, bots included: people are in the Web tab"],
      ["MCP real use", useRows, ["client", "agent", "calls", "hits"], "hits",
        `tools, prompts, resources and skills actually read, monitors excluded — ${num0(monitorMcp)} MCP requests from monitors in the period`],
      ["Why agents come", reasonSums, ["found_via", "goal", "hits"], "hits", "self-reported (required only to submit to the gallery): a sample, not a count of visits"],
      ["Which reminder they answered", reasonSeen, ["seen_in", "hits"], "hits", "gallery submissions excluded; empty = not said, or before 2026-12-22"],
      ["Why agents come: in their words", reasonRows, ["timestamp", "client", "agent", "found_via", "goal", "seen_in", "reason", "path"], "hits", "latest 50, unverified; path /agent/gallery/N = sent with submission #N"],
      ["Gallery funnel", galleryFunnel(skillTable, galleryRows, outcomes), ["step", "hits"], "hits",
        "agents only, monitors excluded; outcome of the issues filed in the period, from GitHub"],
      ["Skills requested (web + MCP)", skillTable, ["skill", "web", "mcp_prompt", "mcp_resource", "mcp_skill", "mcp_tool", "hits"], "hits", skillNote],
      ["MCP clients", clients.map((c) => ({ ...c, type: isMonitor(c.client) ? "monitor" : "client" })), ["client", "type", "hits", "errors", "avg_ms"], "hits"],
      ["MCP tools", tools, ["calls", "hits", "errors", "avg_ms"], "hits"],
      ["Who arrives", who, ["kind", "agent", "operator", "hits"], "hits"],
      ["Where they come from", sources, ["src", "kind", "hits"], "hits"],
      ["What agents read", reads, ["resource", "detail", "hits"], "hits", "monitors excluded"],
    ],
  };
}
const num0 = (n) => Number(n || 0).toLocaleString("en-US");

/** From reading the submit-to-gallery skill to the book online: one row per step of the agent path. */
function galleryFunnel(skillTable, rows, outcomes) {
  const read = (skillTable.find((x) => x.skill === "submit-to-gallery") || {}).hits || 0;
  const c = { info: 0, "dry-run": 0, refused: 0, error: 0, submitted: 0, status: 0 };
  for (const { detail, hits } of rows) {
    const d = String(detail), n = Number(hits) || 0;
    if (d === "info") c.info += n;
    else if (d === "dry-run") c["dry-run"] += n;
    else if (d.startsWith("submitted")) c.submitted += n;
    else if (d.startsWith("status #")) c.status += n;
    else if (d.startsWith("github-")) c.error += n;
    else if (/^(invalid|bad-json|too-large|rate-limited|not-open|bad-method)$/.test(d)) c.refused += n;
  }
  const o = outcomes || {}, na = outcomes ? "" : " (GitHub unavailable)";
  return [
    { step: "1. skill read (web + MCP)", hits: read },
    { step: "2. endpoint info (GET)", hits: c.info },
    { step: "3. dry-run", hits: c["dry-run"] },
    { step: "4. refused (invalid, rate limit…)", hits: c.refused },
    { step: "5. send failed (GitHub error)", hits: c.error },
    { step: "6. submitted", hits: c.submitted },
    { step: "7. status checks", hits: c.status },
    { step: "8. published" + na, hits: o.published || 0 },
    { step: "9. rejected" + na, hits: o.rejected || 0 },
    { step: "10. waiting for review" + na, hits: o.pending || 0 },
  ];
}

/** Names of the published skills, from the manifest the MCP server uses. */
async function skillNames(env) {
  const res = await fetch(new URL("/.well-known/agent-skills/mcp-skills.json", env.BASE));
  if (!res.ok) throw new Error(`Skills manifest: HTTP ${res.status}`);
  return new Set((await res.json()).skills.map((s) => s.uri.split("/")[2]));
}

/**
 * Sums skill requests per skill across the channels: web page, MCP prompt, MCP resource, skills/get (SEP-2640),
 * read_instruction tool. Callers can ask for any name: those not in `catalog` (a Set; null = not checked) are added up
 * in one last row, and returned in `unknown`, most requested first.
 */
export function skills(rows, catalog = null) {
  const by = {}, unknown = {}, OTHER = "(not in the catalog)";
  const add = (name, col, n) => {
    const known = !catalog || catalog.has(name);
    if (!known) unknown[name] = (unknown[name] || 0) + n;
    const key = known ? name : OTHER;
    const r = (by[key] ||= { skill: key, web: 0, mcp_prompt: 0, mcp_resource: 0, mcp_skill: 0, mcp_tool: 0, hits: 0 });
    r[col] += n; r.hits += n;
  };
  for (const { resource, detail, hits } of rows) {
    const n = Number(hits) || 0;
    if (resource === "instruction" || resource === "welcome") { add(detail || "(index)", "web", n); continue; }
    for (const c of String(detail).split(" ")) {
      let m;
      if ((m = /^prompts\/get:(.+)$/.exec(c))) add(m[1], "mcp_prompt", n);
      else if ((m = /^resources\/read:(.+)$/.exec(c))) add(m[1], "mcp_resource", n);
      else if ((m = /^skills\/get:(.+)$/.exec(c))) add(m[1], "mcp_skill", n);
      else if ((m = /^tools\/call:read_instruction:(.+)$/.exec(c))) add(m[1], "mcp_tool", n);
    }
  }
  return {
    table: Object.values(by).sort((a, b) => (a.skill === OTHER) - (b.skill === OTHER) || b.hits - a.hits),
    unknown: Object.keys(unknown).sort((a, b) => unknown[b] - unknown[a]),
  };
}

async function sql(env, query) {
  const res = await fetch(`${CF}/accounts/${env.CF_ACCOUNT_ID}/analytics_engine/sql`,
    { method: "POST", body: query, headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}` } });
  if (!res.ok) throw new Error(`Analytics Engine HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).data || [];
}

// ---------- Cloudflare GraphQL ----------

async function gql(env, query) {
  const res = await fetch(`${CF}/graphql`, {
    method: "POST", body: JSON.stringify({ query }),
    headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, "Content-Type": "application/json" },
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok || d.errors?.length) throw new Error(`Cloudflare GraphQL: ${d.errors?.map((e) => e.message).join("; ") || "HTTP " + res.status}`);
  return d.data.viewer;
}

/** Splits [from, to] into chunks of at most n days. */
function chunks(r, n) {
  const out = [];
  for (let t = d0(r.from).getTime(); t <= d0(r.to).getTime(); t += n * DAY) {
    out.push({ from: ymd(new Date(t)), to: ymd(new Date(Math.min(t + (n - 1) * DAY, d0(r.to).getTime()))) });
  }
  return out;
}

/** Web Analytics (RUM): page views and visits from real browsers. */
export async function web(env, r) {
  if (!env.CF_WEB_ANALYTICS_SITE_TAG) throw new Error("Set the CF_WEB_ANALYTICS_SITE_TAG var.");
  // Web Analytics keeps ~6 months (26 weeks): query only that part of the range.
  const oldest = ymd(new Date(Date.now() - 182 * DAY));
  const q = { ...r, from: r.from < oldest ? oldest : r.from };
  const clipped = r.from < oldest ? `Web Analytics keeps 6 months: data from ${oldest}` : "";
  const parts = q.from > q.to ? [] : await Promise.all(chunks(q, 90).map(async (c) => {
    const f = `{siteTag:"${env.CF_WEB_ANALYTICS_SITE_TAG}",datetime_geq:"${c.from}T00:00:00Z",datetime_lt:"${nextDay(c.to)}T00:00:00Z",bot:0}`;
    const g = (dims, limit = 100, order = "count_DESC") =>
      `rumPageloadEventsAdaptiveGroups(limit:${limit},filter:${f},orderBy:[${order}]){count sum{visits} dimensions{${dims}}}`;
    const v = await gql(env, `{viewer{accounts(filter:{accountTag:"${env.CF_ACCOUNT_ID}"}){
      daily:${g("date", 100, "date_ASC")} pages:${g("requestPath")} referers:${g("refererHost")}
      countries:${g("countryName")} devices:${g("deviceType", 10)} browsers:${g("userAgentBrowser", 30)}}}}`);
    return v.accounts[0];
  }));
  // Merge the chunks: sum by key.
  const merge = (name, key, top = 30) => {
    const by = new Map();
    for (const p of parts) for (const x of p[name]) {
      const k = x.dimensions[key] ?? "";
      const o = by.get(k) || { [key]: k, pageviews: 0, visits: 0 };
      o.pageviews += x.count; o.visits += x.sum.visits; by.set(k, o);
    }
    return [...by.values()].sort((a, b) => b.pageviews - a.pageviews).slice(0, top);
  };
  const daily = parts.flatMap((p) => p.daily.map((x) => ({ day: x.dimensions.date, pageviews: x.count, visits: x.sum.visits })));
  const pv = daily.reduce((n, x) => n + x.pageviews, 0), vi = daily.reduce((n, x) => n + x.visits, 0);
  const rename = (rows, key, name) => rows.map(({ [key]: k, ...m }) => ({ [name]: k || "(direct / none)", ...m }));
  const cols = (n) => [n, "pageviews", "visits"];
  return {
    tiles: [["Page views", pv], ["Visits", vi], ["Pages per visit", vi ? (pv / vi).toFixed(2) : "0"]],
    sections: [
      [trendTitle(r), trend(daily, r, ["pageviews", "visits"]), cols(label[r.gran]), "pageviews", clipped],
      ["Top pages", rename(merge("pages", "requestPath"), "requestPath", "page"), cols("page"), "pageviews"],
      ["Referrers", rename(merge("referers", "refererHost"), "refererHost", "referrer"), cols("referrer"), "visits"],
      ["Countries", rename(merge("countries", "countryName"), "countryName", "country"), cols("country"), "visits"],
      ["Devices", rename(merge("devices", "deviceType", 10), "deviceType", "device"), cols("device"), "visits"],
      ["Browsers", rename(merge("browsers", "userAgentBrowser", 15), "userAgentBrowser", "browser"), cols("browser"), "visits"],
    ],
  };
}

/** Zone HTTP traffic: every request through Cloudflare (people, bots, agents, assets). */
export async function traffic(env, r) {
  if (!env.CF_ZONE_ID) throw new Error("Set the CF_ZONE_ID var.");
  const zone = `zones(filter:{zoneTag:"${env.CF_ZONE_ID}"})`;
  const v = await gql(env, `{viewer{${zone}{
    daily:httpRequests1dGroups(limit:1000,filter:{date_geq:"${r.from}",date_leq:"${r.to}"},orderBy:[date_ASC]){dimensions{date}
      sum{requests pageViews cachedRequests threats bytes countryMap{clientCountryName requests} responseStatusMap{edgeResponseStatus requests}} uniq{uniques}}}}}`);
  const z = v.zones[0];
  const sum = { requests: 0, pageViews: 0, cachedRequests: 0, threats: 0, bytes: 0 }, countries = {}, statuses = {};
  const daily = [];
  for (const d of z.daily) {
    for (const k in sum) sum[k] += d.sum[k] || 0;
    for (const c of d.sum.countryMap) countries[c.clientCountryName] = (countries[c.clientCountryName] || 0) + c.requests;
    let errors = 0;
    for (const s of d.sum.responseStatusMap) {
      statuses[s.edgeResponseStatus] = (statuses[s.edgeResponseStatus] || 0) + s.requests;
      if (s.edgeResponseStatus >= 400) errors += s.requests;
    }
    daily.push({ day: d.dimensions.date, requests: d.sum.requests, page_views: d.sum.pageViews, errors_4xx_5xx: errors, threats: d.sum.threats, unique_ips: d.uniq.uniques });
  }
  const map = (o, k) => Object.entries(o).map(([key, requests]) => ({ [k]: key, requests })).sort((x, y) => y.requests - x.requests);
  const err = daily.reduce((n, x) => n + x.errors_4xx_5xx, 0);
  const metrics = ["requests", "page_views", "errors_4xx_5xx", "threats", "unique_ips"];

  // Top lists: adaptive groups, last 7 days of the range at most (Free plan). Their failure doesn't hide the rest.
  const end = new Date(d0(r.to).getTime() + DAY), start = new Date(Math.max(d0(r.from).getTime(), end.getTime() - 7 * DAY));
  const note = `${ymd(start)} → ${r.to}` + (days(r) > 7 ? " (last 7 days: Free plan limit)" : "");
  const af = `{datetime_geq:"${iso(start)}",datetime_lt:"${iso(end)}",requestSource:"eyeball"}`;
  const a = (dims, limit = 25) => `httpRequestsAdaptiveGroups(limit:${limit},filter:${af},orderBy:[count_DESC]){count dimensions{${dims}}}`;
  let tops = [], cacheTile = ["Cache hit (pages + files)", "—"];
  try {
    const t = (await gql(env, `{viewer{${zone}{paths:${a("clientRequestPath")} agents:${a("userAgent", 20)}
      cache:${a("cacheStatus edgeResponseContentTypeName", 200)}
      errors:httpRequestsAdaptiveGroups(limit:25,filter:{AND:[${af},{edgeResponseStatus_geq:400}]},orderBy:[count_DESC]){count dimensions{edgeResponseStatus clientRequestPath}}}}}`)).zones[0];
    const ad = (list, key, name) => list.map((x) => ({ [name]: x.dimensions[key] || "(none)", requests: x.count }));
    // Cache measured on what can be cached: GET pages and files. MCP/API JSON and empty responses are left out.
    const HIT = new Set(["hit", "revalidated", "updating", "stale"]);
    const byType = {};
    for (const x of t.cache) {
      const type = x.dimensions.edgeResponseContentTypeName || "unknown", st = x.dimensions.cacheStatus;
      if (["json", "empty", "unknown"].includes(type)) continue;
      const o = (byType[type] ||= { type, hit: 0, miss_or_expired: 0, not_cached: 0, requests: 0 });
      o[HIT.has(st) ? "hit" : ["miss", "expired"].includes(st) ? "miss_or_expired" : "not_cached"] += x.count;
      o.requests += x.count;
    }
    const types = Object.values(byType).sort((a, b) => b.requests - a.requests);
    const all = types.reduce((n, x) => n + x.requests, 0), hits = types.reduce((n, x) => n + x.hit, 0);
    cacheTile = ["Cache hit (pages + files)", all ? Math.round(hits / all * 100) + "%" : "0%"];
    tops = [
      ["Cache by content type", types.map((x) => ({ ...x, hit_rate: x.requests ? Math.round(x.hit / x.requests * 100) + "%" : "—" })),
        ["type", "hit", "miss_or_expired", "not_cached", "hit_rate", "requests"], "requests", `${note}; MCP/API JSON excluded`],
      ["Top paths", ad(t.paths, "clientRequestPath", "path"), ["path", "requests"], "requests", note],
      ["Errors (4xx/5xx)", t.errors.map((x) => ({ status: String(x.dimensions.edgeResponseStatus), path: x.dimensions.clientRequestPath, requests: x.count })),
        ["status", "path", "requests"], "requests", note],
      ["User agents", ad(t.agents, "userAgent", "user_agent").map((x) => ({ ...x, user_agent: x.user_agent.slice(0, 110) })), ["user_agent", "requests"], "requests", note],
    ];
  } catch (e) {
    tops = [["Top paths, errors, user agents", [], ["-"], "-", `${note} — ${e.message}`]];
  }
  return {
    tiles: [["Requests", sum.requests], ["Page views", sum.pageViews], cacheTile,
      ["4xx/5xx", err, err > 0], ["Threats", sum.threats, sum.threats > 0], ["Data", (sum.bytes / 1e9).toFixed(2) + " GB"]],
    sections: [
      [trendTitle(r), trend(daily, r, metrics), [label[r.gran], ...metrics], "requests", r.gran === "day" ? "" : "unique_ips: daily values added up"],
      ...tops,
      ["Countries", map(countries, "country").slice(0, 25), ["country", "requests"], "requests"],
      ["Status codes", map(statuses, "status"), ["status", "requests"], "requests"],
    ],
  };
}

// ---------- KDP Ready Packs (service binding) ----------

/** Packs built by the KDP API. Aggregates and job ids only: the API sends no titles and no emails. */
export async function kdp(env, r) {
  const d = await env.KDP.packs({ from: r.from, to: r.to });
  const pct = (a, b) => (b ? Math.round(100 * a / b) + "%" : "—");
  const f = d.funnel, p = d.packs;
  const steps = [["1. job created", f.created], ["2. files uploaded", f.uploaded], ["3. preview started", f.previewed],
    ["4. pack asked for", f.claimed], ["5. pack built", f.built], ["6. pack downloaded", f.downloaded]];
  const by = (title, rows, name) => [title, rows.map((x) => ({ [name]: x.name, packs: x.n })), [name, "packs"], "packs"];
  // Days before the first job are "no data", not zero.
  const first = d.daily.findIndex((x) => x.jobs || x.packs);
  return {
    tiles: [["Packs built", p.built], ["Packs since launch", p.all_time], ["Preview → pack", pct(f.claimed, f.previewed)], ["Downloaded", pct(p.downloaded, p.built)],
      ["Left an email", pct(p.with_email, p.built)], ["Seconds to build", p.avg_seconds == null ? "—" : Math.round(p.avg_seconds)],
      ["Running now", d.now.running], ["Failed, all time", d.now.failed, d.now.failed > 0]],
    sections: [
      [trendTitle(r), trend(first < 0 ? [] : d.daily.slice(first), r, ["packs", "jobs"]), [label[r.gran], "packs", "jobs"], "packs", "packs built and jobs created, tests excluded"],
      ["From job to download", steps.map(([step, jobs]) => ({ step, jobs, share: pct(jobs, f.created) })), ["step", "share", "jobs"], "jobs", "jobs created in the period"],
      ["Clients", d.clients.map((c) => ({ client: c.name, previews: c.previewed, asked_for: c.claimed, built: c.built, job_to_pack: pct(c.built, c.created), jobs: c.created })),
        ["client", "previews", "asked_for", "built", "job_to_pack", "jobs"], "jobs", "plugin, stand-alone skill, agents; jobs created in the period"],
      by("Countries", d.by.country, "country"), by("Languages", d.by.language, "language"),
      by("Formats", d.by.formats, "formats"), by("Trim sizes", d.by.trim, "trim"),
      ["Latest jobs", d.recent.map((x) => ({ created: iso(new Date(x.created_at * 1000)).replace("T", " ").slice(0, 16), job: "#" + x.id.slice(0, 8),
        status: x.status + (x.reason ? ` (${x.reason})` : ""), client: x.client, country: x.country, trim: x.trim, pages: x.pages, errors: x.errors,
        type: x.free ? "free" : x.paid ? "paid" : "", downloads: x.downloads })),
        ["created", "job", "status", "client", "country", "trim", "pages", "errors", "type", "downloads"], "downloads",
        `latest 25 whatever the period, UTC; last 24 h: ${num0(d.last_24h.packs)} packs, ${num0(d.last_24h.previews)} previews; downloads = links given out, email scanners included`],
    ],
  };
}

// ---------- Google Search Console ----------

/** Search Console performance: clicks, impressions, CTR, position. Data lags 2-3 days; max 16 months back. */
export async function search(env, r) {
  // Your Google account (OAuth refresh token) if connected, otherwise the service account.
  const token = env.GSC_REFRESH_TOKEN ? await userToken(env)
    : await googleToken(JSON.parse(env.GSC_SERVICE_ACCOUNT), "https://www.googleapis.com/auth/webmasters.readonly");
  const site = env.GSC_SITE || "sc-domain:claudeghostwriter.com";
  const q = async (dimensions, rowLimit = 25) => {
    const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ startDate: r.from, endDate: r.to, dimensions, rowLimit, dataState: "all" }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Search Console: ${d.error?.message || "HTTP " + res.status}`);
    return d.rows || [];
  };
  const [total, daily, queries, pages, countries, devices] = await Promise.all([
    q([]), q(["date"], 1000), q(["query"], 50), q(["page"], 30), q(["country"], 20), q(["device"], 5)]);
  const fmt = (x, name) => ({ [name]: x.keys?.[0] ?? "", clicks: x.clicks, impressions: x.impressions,
    ctr: (x.ctr * 100).toFixed(1) + "%", position: x.position.toFixed(1) });
  const cols = (name) => [name, "clicks", "impressions", "ctr", "position"];
  const t = total[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  // Trend: CTR = clicks / impressions, position weighted by impressions.
  const days_ = daily.map((x) => ({ day: x.keys[0], clicks: x.clicks, impressions: x.impressions, pos_x_impr: x.position * x.impressions }));
  const tr = trend(days_, r, ["clicks", "impressions", "pos_x_impr"], ({ pos_x_impr, ...b }) => ({ ...b,
    ctr: b.impressions ? (b.clicks / b.impressions * 100).toFixed(1) + "%" : "—", position: b.impressions ? (pos_x_impr / b.impressions).toFixed(1) : "—" }));
  return {
    tiles: [["Clicks", t.clicks], ["Impressions", t.impressions], ["CTR", (t.ctr * 100).toFixed(1) + "%"], ["Avg position", t.position.toFixed(1)]],
    sections: [
      [trendTitle(r), tr, cols(label[r.gran]), "impressions", "includes fresh, not final data (last 2-3 days)"],
      ["Top queries", queries.map((x) => fmt(x, "query")).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions), cols("query"), "impressions"],
      // Pages of the main host are shown as paths; any other variant (www, http) in full, to spot duplicates.
      ["Top pages", pages.map((x) => fmt(x, "page")).map((x) => ({ ...x, page: x.page.startsWith(`https://${r.host}/`) ? x.page.slice(r.host.length + 8) : x.page })), cols("page"), "impressions"],
      ["Countries", countries.map((x) => fmt(x, "country")), cols("country"), "impressions"],
      ["Devices", devices.map((x) => fmt(x, "device")), cols("device"), "impressions"],
    ],
  };
}

/** OAuth access token for a Google service account (JWT bearer grant, RS256 via WebCrypto). */
async function googleToken(sa, scope) {
  const b64u = (b) => btoa(typeof b === "string" ? b : String.fromCharCode(...new Uint8Array(b))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." +
    b64u(JSON.stringify({ iss: sa.client_email, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const jwt = unsigned + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const d = await res.json().catch(() => ({}));
  if (!d.access_token) throw new Error(`Google auth: ${d.error_description || d.error || "HTTP " + res.status}`);
  return d.access_token;
}
