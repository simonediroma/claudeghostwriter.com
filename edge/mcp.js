/**
 * Minimal MCP server (Streamable HTTP, stateless, JSON responses) for the edge Worker.
 * Exposes the same site tools used by WebMCP (site → agent-tools.js), and the skills as
 * MCP prompts and as resources, and through the Skills over MCP extension (io.modelcontextprotocol/skills,
 * SEP-2640): skills/list, skills/get and resources/read on skill://<name>/SKILL.md.
 * No sessions: each POST is an independent JSON-RPC request.
 * Also: server/discover (spec 2026-07-28, SEP-2575: capabilities without initialize, cacheable),
 * resources/templates/list (skill://{name}/SKILL.md), and a pointer to /a2a for A2A's message/send.
 *
 * Telemetry (no server state): on initialize the client's clientInfo (name/version) is encoded in the
 * Mcp-Session-Id it gets back; clients echo that header on every later request, so each call can be
 * attributed to its MCP client. Stateless clients (2026-07-28) send clientInfo in _meta on each request instead.
 * ctx.catalog: folder of the guides when it is not the site's main catalog (edge/openai.js); then only its guides are readable.
 * ctx.client and ctx.errors are read by the Worker for the log.
 */
const SKILLS_EXT = "io.modelcontextprotocol/skills";
const CATALOG = "/.well-known/agent-skills";
const CACHE = { resultType: "complete", ttlMs: 300000, cacheScope: "public" };
const invalid = (message) => Object.assign(new Error(message), { code: -32602 });

async function skillEntries(ctx) {
  const r = await ctx.fetch(new URL(`${ctx.catalog || CATALOG}/mcp-skills.json`, ctx.base).href);
  if (!r.ok) throw new Error(`Skills manifest: HTTP ${r.status}`);
  return (await r.json()).skills;
}

/** skill://<name>/SKILL.md → name, or null. */
function skillName(uri) {
  const m = /^skill:\/\/([a-z0-9-]+)\/SKILL\.md$/.exec(String(uri || ""));
  return m ? m[1] : null;
}
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

export async function handleMcp(req, site, ctx) {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
    "Access-Control-Expose-Headers": "Mcp-Session-Id",
  };
  ctx.errors = 0;
  ctx.client = clientFromSession(req.headers.get("Mcp-Session-Id"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method === "GET") {
    // No server-side SSE stream: info for whoever opens the URL in a browser.
    return Response.json({ name: site.info.name, transport: "streamable-http", usage: "POST JSON-RPC 2.0 messages here", ...(ctx.catalog ? {} : { card: "/.well-known/mcp/server-card.json" }) },
      { status: 405, headers: { ...cors, Allow: "POST, OPTIONS" } });
  }
  if (req.method !== "POST") return new Response(null, { status: 405, headers: cors });

  let body;
  try { body = await req.json(); } catch { return Response.json(rpcError(null, -32700, "Parse error"), { status: 400, headers: cors }); }
  const batch = Array.isArray(body);
  const out = [];
  for (const msg of batch ? body : [body]) {
    const res = await dispatch(msg, site, ctx);
    if (res) out.push(res);
  }
  if (!out.length) return new Response(null, { status: 202, headers: cors });
  const headers = ctx.session ? { ...cors, "Mcp-Session-Id": ctx.session } : cors;
  return Response.json(batch ? out : out[0], { headers });
}

async function dispatch(msg, site, ctx) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") { ctx.errors++; return rpcError(msg?.id ?? null, -32600, "Invalid Request"); }
  const { id, method, params = {} } = msg;
  // Log detail: method, tool/prompt/resource, and for tools the "name" argument (e.g. which skill read_instruction read).
  const arg = method === "tools/call" && typeof params.arguments?.name === "string" ? ":" + params.arguments.name.replace(/[^\w.-]+/g, "-").slice(0, 60) : "";
  ctx.onCall?.(method + (params.name ? ":" + params.name + arg : params.uri ? ":" + String(params.uri).split("/").slice(-2, -1)[0] : ""));
  if (id === undefined) return null; // notification
  try {
    return { jsonrpc: "2.0", id, result: await call(method, params, site, ctx) };
  } catch (e) {
    ctx.errors++;
    return rpcError(id, e.code || -32603, e.message || "Internal error");
  }
}

async function call(method, params, site, ctx) {
  const metaClient = params._meta?.["io.modelcontextprotocol/clientInfo"];
  if (metaClient?.name) ctx.client = clean([metaClient.name, metaClient.version].filter(Boolean).join("/"));
  const capabilities = { tools: {}, prompts: {}, resources: {}, extensions: { [SKILLS_EXT]: {} } };
  const serverInfo = { name: site.info.name, title: site.info.title, version: site.info.version, websiteUrl: ctx.base };
  switch (method) {
    case "server/discover":
      // Spec 2026-07-28: no session needed. Versions listed are the ones this server speaks (initialize-based);
      // a client that needs only 2026-07-28 falls back to initialize.
      return { supportedVersions: VERSIONS, capabilities, instructions: site.info.instructions,
        _meta: { "io.modelcontextprotocol/serverInfo": serverInfo }, resultType: "complete", ttlMs: 3600000, cacheScope: "public" };
    case "initialize": {
      const ci = params.clientInfo || {};
      ctx.client = clean([ci.name, ci.version].filter(Boolean).join("/")) || "unknown";
      ctx.session = crypto.randomUUID().replace(/-/g, "").slice(0, 16) + "~" + ctx.client;
      return {
        protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities,
        serverInfo,
        instructions: site.info.instructions,
      };
    }
    case "ping":
      return {};
    case "skills/list":
      return { skills: await skillEntries(ctx), ...CACHE };
    case "skills/get": {
      const entry = (await skillEntries(ctx)).find((e) => e.uri === params.uri);
      if (!entry) throw invalid(`Unknown skill: ${params.uri}`);
      return { skill: entry, ...CACHE };
    }
    case "tools/list":
      return { tools: site.tools.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })) };
    case "tools/call": {
      const tool = site.tools.find((t) => t.name === params.name);
      if (!tool) throw Object.assign(new Error(`Unknown tool: ${params.name}`), { code: -32602 });
      try {
        const r = await tool.execute(params.arguments || {}, ctx);
        return { content: [{ type: "text", text: typeof r === "string" ? r : JSON.stringify(r, null, 2) }] };
      } catch (e) {
        ctx.errors++;
        return { content: [{ type: "text", text: String(e.message || e) }], isError: true };
      }
    }
    case "prompts/list": {
      const skills = await site.skills(ctx);
      return { prompts: skills.map((s) => ({ name: s.name, description: s.description })) };
    }
    case "prompts/get": {
      const skills = await site.skills(ctx);
      const s = skills.find((x) => x.name === params.name);
      if (!s) throw Object.assign(new Error(`Unknown prompt: ${params.name}`), { code: -32602 });
      const text = await site.skillText(s.name, ctx);
      return { description: s.description, messages: [{ role: "user", content: { type: "text", text: `Follow this skill.\n\n${text}` } }] };
    }
    case "resources/list": {
      const skills = await site.skills(ctx);
      return { resources: skills.map((s) => ({ uri: new URL(s.url, ctx.base).href, name: s.name, description: s.description, mimeType: "text/markdown" })) };
    }
    case "resources/templates/list":
      return { resourceTemplates: [{ uriTemplate: "skill://{name}/SKILL.md", name: "skill", title: "Ghost Writer skill",
        description: "A Ghost Writer method skill by name (see skills/list or resources/list).", mimeType: "text/markdown" }] };
    case "message/send":
      throw Object.assign(new Error(`message/send is an A2A method: this is the MCP endpoint. Send A2A messages to ${new URL("/a2a", ctx.base).href}`), { code: -32601 });
    case "resources/read": {
      const uri = String(params.uri || "");
      const name = skillName(uri);
      if (name) {
        if (!(await skillEntries(ctx)).some((e) => e.uri === uri)) throw invalid(`Unknown skill: ${uri}`);
        const r = await ctx.fetch(new URL(`${ctx.catalog || CATALOG}/${name}/SKILL.md`, ctx.base).href);
        if (!r.ok) throw new Error(`Skill ${name}: HTTP ${r.status}`);
        return { contents: [{ uri, mimeType: "text/markdown", text: await r.text() }], ...CACHE };
      }
      if (ctx.catalog ? !(await site.skills(ctx)).some((s) => new URL(s.url, ctx.base).href === uri) : !uri.startsWith(ctx.base)) throw Object.assign(new Error("Unknown resource"), { code: -32602 });
      const r = await ctx.fetch(uri);
      if (!r.ok) throw Object.assign(new Error("Resource not found"), { code: -32602 });
      return { contents: [{ uri, mimeType: "text/markdown", text: await r.text() }] };
    }
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

/** Client name/version, reduced to safe header characters. */
function clean(s) {
  return String(s || "").replace(/[^A-Za-z0-9._\/-]+/g, "-").slice(0, 64);
}

/** Client recorded in a session id we issued ("<random>~<client>"); empty for other ids. */
function clientFromSession(id) {
  const m = /^[0-9a-f]{16}~(.+)$/.exec(id || "");
  return m ? clean(m[1]) : "";
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
