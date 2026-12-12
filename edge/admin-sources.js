/**
 * Data sources of the /admin dashboard (admin.js). Each function returns { tiles, sections } where
 * tiles = [[label, value, alert?]] and sections = [[title, rows, cols, barColumn, note?]].
 *
 *  agents   Workers Analytics Engine "agent_activity" (SQL API; schema in agents.js)
 *  web      Cloudflare Web Analytics (RUM, real browsers) — GraphQL rumPageloadEventsAdaptiveGroups
 *  traffic  Cloudflare zone HTTP traffic (every request, bots included) — GraphQL httpRequests1dGroups +
 *           httpRequestsAdaptiveGroups (top paths/errors/user agents; referrers are in "web"): at most the last 7 days on the Free plan)
 *  search   Google Search Console — searchAnalytics.query with a service account (JWT RS256)
 */
const CF = "https://api.cloudflare.com/client/v4";

// ---------- Agents & MCP (Analytics Engine) ----------

export async function agents(env, host, days) {
  const where = `timestamp > NOW() - INTERVAL '${days}' DAY AND blob1 = '${host.replace(/'/g, "")}'`;
  const q = (select, extra = "", group = "", order = "hits DESC", limit = 30) =>
    sql(env, `SELECT ${select}, SUM(_sample_interval) AS hits FROM agent_activity WHERE ${where} ${extra} ` +
      `${group ? "GROUP BY " + group : ""} ORDER BY ${order} LIMIT ${limit}`);
  const avg = "ROUND(SUM(double4 * _sample_interval) / SUM(_sample_interval)) AS avg_ms";
  const errs = "SUM(double5 * _sample_interval) AS errors";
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
  return {
    tiles: [["Requests", t.hits], ["People", t.humans], ["Agents", t.agents], ["Crawlers", t.crawlers], ["MCP requests", t.mcp],
      ["MCP errors", t.mcp_errors, Number(t.mcp_errors) > 0]],
    sections: [
      ["Per day", daily.map((r) => ({ ...r, day: String(r.day).slice(0, 10) })), ["day", "hits", "mcp"], "hits"],
      ["Skills requested (web + MCP)", skills(skillRows), ["skill", "web", "mcp_prompt", "mcp_resource", "mcp_tool", "hits"], "hits"],
      ["MCP clients", clients, ["client", "hits", "errors", "avg_ms"], "hits"],
      ["MCP tools", tools, ["calls", "hits", "errors", "avg_ms"], "hits"],
      ["MCP calls by agent", mcpAgents, ["agent", "calls", "hits"], "hits"],
      ["Who arrives", who, ["kind", "agent", "operator", "hits"], "hits"],
      ["Where they come from", sources, ["src", "kind", "hits"], "hits"],
      ["What agents read", reads, ["resource", "detail", "hits"], "hits"],
    ],
  };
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

async function sql(env, query) {
  const r = await fetch(`${CF}/accounts/${env.CF_ACCOUNT_ID}/analytics_engine/sql`,
    { method: "POST", body: query, headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}` } });
  if (!r.ok) throw new Error(`Analytics Engine HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return (await r.json()).data || [];
}

// ---------- Cloudflare GraphQL ----------

async function gql(env, query) {
  const r = await fetch(`${CF}/graphql`, {
    method: "POST", body: JSON.stringify({ query }),
    headers: { Authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, "Content-Type": "application/json" },
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.errors?.length) throw new Error(`Cloudflare GraphQL: ${d.errors?.map((e) => e.message).join("; ") || "HTTP " + r.status}`);
  return d.data.viewer;
}

const since = (days) => new Date(Date.now() - days * 864e5);
const iso = (d) => d.toISOString().replace(/\.\d+Z$/, "Z");
const ymd = (d) => d.toISOString().slice(0, 10);

/** Web Analytics (RUM): page views and visits from real browsers. */
export async function web(env, days) {
  if (!env.CF_WEB_ANALYTICS_SITE_TAG) throw new Error("Set the CF_WEB_ANALYTICS_SITE_TAG var.");
  const f = `{siteTag:"${env.CF_WEB_ANALYTICS_SITE_TAG}",datetime_geq:"${iso(since(days))}",bot:0}`;
  const g = (dims, limit = 30, order = "count_DESC") =>
    `rumPageloadEventsAdaptiveGroups(limit:${limit},filter:${f},orderBy:[${order}]){count sum{visits} dimensions{${dims}}}`;
  const v = await gql(env, `{viewer{accounts(filter:{accountTag:"${env.CF_ACCOUNT_ID}"}){
    total:rumPageloadEventsAdaptiveGroups(limit:1,filter:${f}){count sum{visits}}
    daily:${g("date", 100, "date_ASC")} pages:${g("requestPath")} referers:${g("refererHost")}
    countries:${g("countryName")} devices:${g("deviceType", 10)} browsers:${g("userAgentBrowser", 15)}}}}`);
  const a = v.accounts[0];
  const rows = (list, key, name = key) => list.map((r) => ({ [name]: r.dimensions[key], pageviews: r.count, visits: r.sum.visits }));
  const t = a.total[0] || { count: 0, sum: { visits: 0 } };
  return {
    tiles: [["Page views", t.count], ["Visits", t.sum.visits], ["Pages per visit", t.sum.visits ? (t.count / t.sum.visits).toFixed(2) : "0"]],
    sections: [
      ["Per day", rows(a.daily, "date", "day"), ["day", "pageviews", "visits"], "pageviews"],
      ["Top pages", rows(a.pages, "requestPath", "page"), ["page", "pageviews", "visits"], "pageviews"],
      ["Referrers", rows(a.referers, "refererHost", "referrer").map((r) => ({ ...r, referrer: r.referrer || "(direct / none)" })), ["referrer", "pageviews", "visits"], "visits"],
      ["Countries", rows(a.countries, "countryName", "country"), ["country", "pageviews", "visits"], "visits"],
      ["Devices", rows(a.devices, "deviceType", "device"), ["device", "pageviews", "visits"], "visits"],
      ["Browsers", rows(a.browsers, "userAgentBrowser", "browser"), ["browser", "pageviews", "visits"], "visits"],
    ],
  };
}

/** Zone HTTP traffic: every request through Cloudflare (people, bots, agents, assets). */
export async function traffic(env, days) {
  if (!env.CF_ZONE_ID) throw new Error("Set the CF_ZONE_ID var.");
  const top = Math.min(days, 7); // adaptive groups: last 7 days at most on the Free plan
  const af = `{datetime_geq:"${iso(since(top))}",datetime_lt:"${iso(new Date())}",requestSource:"eyeball"}`;
  const a = (dims, limit = 25) => `httpRequestsAdaptiveGroups(limit:${limit},filter:${af},orderBy:[count_DESC]){count dimensions{${dims}}}`;
  const v = await gql(env, `{viewer{zones(filter:{zoneTag:"${env.CF_ZONE_ID}"}){
    daily:httpRequests1dGroups(limit:100,filter:{date_geq:"${ymd(since(days - 1))}"},orderBy:[date_ASC]){dimensions{date}
      sum{requests pageViews cachedRequests threats bytes countryMap{clientCountryName requests} responseStatusMap{edgeResponseStatus requests}} uniq{uniques}}
    paths:${a("clientRequestPath")} agents:${a("userAgent", 20)}
    errors:httpRequestsAdaptiveGroups(limit:25,filter:{AND:[${af},{edgeResponseStatus_geq:400}]},orderBy:[count_DESC]){count dimensions{edgeResponseStatus clientRequestPath}}}}}`);
  const z = v.zones[0];
  const sum = { requests: 0, pageViews: 0, cachedRequests: 0, threats: 0, bytes: 0 }, countries = {}, statuses = {};
  for (const d of z.daily) {
    for (const k in sum) sum[k] += d.sum[k] || 0;
    for (const c of d.sum.countryMap) countries[c.clientCountryName] = (countries[c.clientCountryName] || 0) + c.requests;
    for (const s of d.sum.responseStatusMap) statuses[s.edgeResponseStatus] = (statuses[s.edgeResponseStatus] || 0) + s.requests;
  }
  const map = (o, k) => Object.entries(o).map(([key, requests]) => ({ [k]: key, requests })).sort((x, y) => y.requests - x.requests);
  const err = Object.entries(statuses).reduce((n, [s, r]) => n + (Number(s) >= 400 ? r : 0), 0);
  const note = top < days ? `last ${top} days (Free plan limit)` : "";
  const ad = (list, key, name) => list.map((r) => ({ [name]: r.dimensions[key] || "(none)", requests: r.count }));
  return {
    tiles: [["Requests", sum.requests], ["Page views", sum.pageViews], ["Cached", sum.requests ? Math.round(sum.cachedRequests / sum.requests * 100) + "%" : "0%"],
      ["4xx/5xx", err, err > 0], ["Threats", sum.threats, sum.threats > 0], ["Data", (sum.bytes / 1e9).toFixed(2) + " GB"]],
    sections: [
      ["Per day", z.daily.map((d) => ({ day: d.dimensions.date, requests: d.sum.requests, page_views: d.sum.pageViews, unique_ips: d.uniq.uniques })),
        ["day", "requests", "page_views", "unique_ips"], "requests"],
      ["Top paths", ad(z.paths, "clientRequestPath", "path"), ["path", "requests"], "requests", note],
      ["Errors (4xx/5xx)", z.errors.map((r) => ({ status: String(r.dimensions.edgeResponseStatus), path: r.dimensions.clientRequestPath, requests: r.count })),
        ["status", "path", "requests"], "requests", note],
      ["User agents", ad(z.agents, "userAgent", "user_agent").map((r) => ({ ...r, user_agent: r.user_agent.slice(0, 110) })), ["user_agent", "requests"], "requests", note],
      ["Countries", map(countries, "country").slice(0, 25), ["country", "requests"], "requests"],
      ["Status codes", map(statuses, "status"), ["status", "requests"], "requests"],
    ],
  };
}

// ---------- Google Search Console ----------

/** Search Console performance: clicks, impressions, CTR, position. Data lags 2-3 days. */
export async function search(env, days) {
  if (!env.GSC_SERVICE_ACCOUNT) throw new Error("Set the GSC_SERVICE_ACCOUNT secret (service account JSON key).");
  const token = await googleToken(JSON.parse(env.GSC_SERVICE_ACCOUNT), "https://www.googleapis.com/auth/webmasters.readonly");
  const site = env.GSC_SITE || "sc-domain:claudeghostwriter.com";
  const end = new Date(), start = since(days);
  const q = async (dimensions, rowLimit = 25) => {
    const r = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ startDate: ymd(start), endDate: ymd(end), dimensions, rowLimit, dataState: "all" }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Search Console: ${d.error?.message || "HTTP " + r.status}`);
    return d.rows || [];
  };
  const [total, daily, queries, pages, countries, devices] = await Promise.all([
    q([]), q(["date"], 100), q(["query"], 50), q(["page"], 30), q(["country"], 20), q(["device"], 5)]);
  const fmt = (r, name) => ({ [name]: r.keys?.[0] ?? "", clicks: r.clicks, impressions: r.impressions,
    ctr: (r.ctr * 100).toFixed(1) + "%", position: r.position.toFixed(1) });
  const cols = (name) => [name, "clicks", "impressions", "ctr", "position"];
  const t = total[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
  return {
    tiles: [["Clicks", t.clicks], ["Impressions", t.impressions], ["CTR", (t.ctr * 100).toFixed(1) + "%"], ["Avg position", t.position.toFixed(1)]],
    sections: [
      ["Per day", daily.map((r) => fmt(r, "day")), cols("day"), "impressions", "includes fresh, not final data"],
      ["Top queries", queries.map((r) => fmt(r, "query")).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions), cols("query"), "impressions"],
      ["Top pages", pages.map((r) => fmt(r, "page")).map((r) => ({ ...r, page: r.page.replace(/^https?:\/\/[^/]+/, "") || "/" })), cols("page"), "impressions"],
      ["Countries", countries.map((r) => fmt(r, "country")), cols("country"), "impressions"],
      ["Devices", devices.map((r) => fmt(r, "device")), cols("device"), "impressions"],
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
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const d = await r.json().catch(() => ({}));
  if (!d.access_token) throw new Error(`Google auth: ${d.error_description || d.error || "HTTP " + r.status}`);
  return d.access_token;
}
