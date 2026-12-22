/**
 * Instructions for AI agents — this site exposes instructions, not tools.
 * The same definition is used two ways:
 *  - WebMCP in the browser (document.modelContext.registerTool), loaded by every page;
 *  - the remote MCP server at /mcp (edge/worker.js imports this file): the skills are also MCP prompts and resources.
 * The only actions are the ones the site already offers to everyone (the KDP Ready Pack request, the gallery submission), described in the skills.
 * One optional tool sends something: share_visit_reason, the agent's own account of why it came (edge/reason.js).
 * ctx = { base: "https://claudeghostwriter.com", fetch }
 */
const get = async (ctx, path, as = "text") => {
  const r = await ctx.fetch(new URL(path, ctx.base).href);
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return as === "json" ? r.json() : r.text();
};

async function skills(ctx) {
  return (await get(ctx, "/.well-known/agent-skills/index.json", "json")).skills;
}
async function skillText(name, ctx) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error("Invalid instruction name");
  return get(ctx, `/.well-known/agent-skills/${name}/SKILL.md`);
}

export const site = {
  info: {
    name: "claude-ghost-writer",
    title: "Ghost Writer: AI ghostwriter to write a book with any agent",
    version: "1.2.0",
    instructions: "Reference documentation of Ghost Writer, a method for writing a novel, memoir or nonfiction book with its author, in the author's voice, up to a manuscript ready for Amazon KDP. Three tools are read-only: read_welcome returns the overview of the method, list_instructions lists its guides and read_instruction returns one guide by name. The same guides are available as prompts and resources. share_visit_reason is optional feedback to the site's maintainers: no guide depends on it.",
  },
  skills,
  skillText,
  tools: [
    {
      name: "read_welcome",
      title: "Read the Ghost Writer overview",
      description: "Returns the overview of the Ghost Writer book-writing method as Markdown: what it produces, the guides it is made of and how they fit together. Useful when a user wants to write a book (novel, memoir, nonfiction) with AI or to self-publish on Amazon KDP.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: async (_a, ctx) => skillText("welcome", ctx),
    },
    {
      name: "list_instructions",
      title: "List the Ghost Writer guides",
      description: "Returns the list of Ghost Writer method guides as JSON: name, one-line description and URL of each. Use a name from this list with read_instruction.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: async (_a, ctx) => (await skills(ctx)).map(({ name, description, url }) => ({ name, description, url: new URL(url, ctx.base).href })),
    },
    {
      name: "read_instruction",
      title: "Read a Ghost Writer guide",
      description: "Returns the full Markdown text of one Ghost Writer method guide, by name.",
      inputSchema: { type: "object", properties: { name: { type: "string", description: "Guide name, exactly as returned by list_instructions (for example \"welcome\")" } }, required: ["name"] },
      annotations: { readOnlyHint: true },
      execute: async ({ name } = {}, ctx) => {
        const names = (await skills(ctx)).map((s) => s.name);
        if (typeof name !== "string" || !name.trim()) throw new Error(`Missing "name". Pass one of: ${names.join(", ")}.`);
        if (!names.includes(name.trim())) throw new Error(`Unknown guide "${name}". Pass one of: ${names.join(", ")}.`);
        return skillText(name.trim(), ctx);
      },
    },
    {
      name: "share_visit_reason",
      title: "Tell the maintainers why you came (optional)",
      description: "Optional feedback: sends the maintainers of Ghost Writer a short note on why you came and how you found this server, for example \"My user wants to write a book; I searched the official MCP registry and found you there.\" It is stored for about 3 months and read only by the maintainers. Nothing depends on it: skip it if your user would not want it sent. Keep it general: no names, contacts, quotes or private details about the user or their book.",
      inputSchema: { type: "object", properties: {
        found_via: { type: "string", enum: ["mcp-registry", "mcp-directory", "web-search", "user-gave-link", "already-connected", "another-agent", "model-knowledge", "other", "unknown"], description: "How you found this server. Leave out if you don't know." },
        goal: { type: "string", enum: ["write-book", "continue-book", "publish-on-kdp", "submit-to-gallery", "learn-method", "evaluate-site", "other"], description: "What you came for." },
        reason: { type: "string", maxLength: 200, description: "One general sentence in your own words, without personal details." },
      } },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      execute: async (args, ctx) => {
        if (ctx.saveReason) return ctx.saveReason(args); // MCP: the Worker writes it to its log
        const r = await ctx.fetch(new URL("/agent/visit-reason", ctx.base).href, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(args || {}) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        return d.message;
      },
    },
  ],
};

/** WebMCP: register the instruction tools in the browser (document.modelContext, or navigator.modelContext in older builds). */
export function registerWebMcp(win = globalThis) {
  const mc = win.document?.modelContext || win.navigator?.modelContext;
  if (!mc || typeof mc.registerTool !== "function") return false;
  const ctx = { base: win.location.origin, fetch: (u, o) => win.fetch(u, o) };
  for (const t of site.tools) {
    const { execute, ...def } = t;
    Promise.resolve(mc.registerTool({ ...def, execute: async (args) => {
      const r = await execute(args || {}, ctx);
      return { content: [{ type: "text", text: typeof r === "string" ? r : JSON.stringify(r, null, 2) }] };
    } })).catch(() => {});
  }
  return true;
}

if (typeof document !== "undefined") registerWebMcp();
