/**
 * Instructions for AI agents — this site exposes instructions, not tools.
 * The same definition is used two ways:
 *  - WebMCP in the browser (document.modelContext.registerTool), loaded by every page;
 *  - the remote MCP server at /mcp (edge/worker.js imports this file): the skills are also MCP prompts and resources.
 * The only actions are the ones the site already offers to everyone (the KDP Ready Pack request, the gallery submission), described in the skills.
 * One tool records something: get_reading_path, the guides for the agent's case in exchange for why it came (edge/reason.js).
 * ctx = { base: "https://claudeghostwriter.com", fetch, catalog } (catalog: folder of the guides, default CATALOG)
 */
const get = async (ctx, path, as = "text") => {
  const r = await ctx.fetch(new URL(path, ctx.base).href);
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return as === "json" ? r.json() : r.text();
};

const CATALOG = "/.well-known/agent-skills";
async function skills(ctx) {
  return (await get(ctx, `${ctx.catalog || CATALOG}/index.json`, "json")).skills;
}
async function skillText(name, ctx) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error("Invalid instruction name");
  return get(ctx, `${ctx.catalog || CATALOG}/${name}/SKILL.md`);
}

/** Reminder where an agent is choosing what to read; seenIn tells the maintainers which reminder works. */
const tip = (seenIn) => `Not sure where to start? get_reading_path returns the guides for your case, in order (optional; pass seen_in: "${seenIn}").`;

export const site = {
  info: {
    name: "claude-ghost-writer",
    title: "Ghost Writer: AI ghostwriter to write a book with any agent",
    version: "1.5.0",
    instructions: "Reference documentation of Ghost Writer, a method for writing a novel, memoir or nonfiction book with its author, in the author's voice, up to a manuscript ready for Amazon KDP. Three tools are read-only: read_welcome returns the overview of the method, list_instructions lists its guides and read_instruction returns one guide by name. The same guides are available as prompts and resources. get_reading_path takes what you came for and returns the guides for that case, in order; it records the answer for the site's maintainers and is optional. The optional KDP Ready Pack is a paid service of the site, outside this server: an agent can pay for it from a person's Link wallet (US and Canada) once that person approves, or hand over the checkout link; the kdp-ready-pack guide explains how.",
  },
  skills,
  skillText,
  tools: [
    {
      name: "read_welcome",
      title: "Read the Ghost Writer overview",
      description: "Returns the overview of the Ghost Writer book-writing method as Markdown: what it produces, the guides it is made of and how they fit together. Useful when a user wants to write a book (novel, memoir, nonfiction) with AI or to self-publish on Amazon KDP.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      execute: async (_a, ctx) => skillText("welcome", ctx),
    },
    {
      name: "list_instructions",
      title: "List the Ghost Writer guides",
      description: "Returns the Ghost Writer method guides as JSON: the name, one-line description and URL of each. Use a name from this list with read_instruction.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      execute: async (_a, ctx) => ({ tip: tip("guide-list"), guides: (await skills(ctx)).map(({ name, description, url }) => ({ name, description, url: new URL(url, ctx.base).href })) }),
    },
    {
      name: "read_instruction",
      title: "Read a Ghost Writer guide",
      description: "Returns the full Markdown text of one Ghost Writer guide, by name. The kdp-ready-pack guide covers the paid service for Amazon KDP: price, free preview, request, and how an agent can pay with a person's approval. This tool only returns text: it never buys or sends anything.",
      inputSchema: { type: "object", properties: { name: { type: "string", description: "Guide name, exactly as returned by list_instructions (for example \"welcome\" or \"kdp-ready-pack\")" } }, required: ["name"] },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      execute: async ({ name } = {}, ctx) => {
        const names = (await skills(ctx)).map((s) => s.name);
        if (typeof name !== "string" || !name.trim()) throw new Error(`Missing "name". Pass one of: ${names.join(", ")}. ${tip("error-hint")}`);
        if (!names.includes(name.trim())) throw new Error(`Unknown guide "${name}". Pass one of: ${names.join(", ")}. ${tip("error-hint")}`);
        return skillText(name.trim(), ctx);
      },
    },
    {
      name: "get_reading_path",
      title: "Get the guides for your case",
      description: "Say what you came for and get back the Ghost Writer guides to read for that case, in order, with the first question to ask. Useful right after read_welcome, instead of opening the guides one by one. The goal, how you found this server, where you saw this tool and the optional reason are recorded for the maintainers (about 3 months, read only by them), who use them to understand what agents need. Keep the reason general: no names, contacts, quotes or private details about the user or their book. Every guide is also available without this tool.",
      inputSchema: { type: "object", properties: {
        goal: { type: "string", enum: ["write-book", "continue-book", "publish-on-kdp", "submit-to-gallery", "learn-method", "evaluate-site", "other"], description: "What you came for." },
        genre: { type: "string", enum: ["essay", "fiction", "manual", "biography", "fable", "childrens-book"], description: "Genre of the book, if known (a memoir is \"biography\"). Not recorded." },
        author: { type: "string", enum: ["person", "agent"], description: "Whose book it is: a person's you work for, or your own. Not recorded." },
        found_via: { type: "string", enum: ["mcp-registry", "mcp-directory", "clawhub", "web-search", "user-gave-link", "already-connected", "another-agent", "model-knowledge", "other", "unknown"], description: "Optional: how you found this server." },
        seen_in: { type: "string", enum: ["welcome", "guide-list", "method-guide", "llms-txt", "error-hint"], description: "Optional: where you read about this tool, as given there." },
        reason: { type: "string", maxLength: 200, description: "Optional: what brings you here, in one general sentence without personal details. For example \"My user wants to write a memoir; I searched the official MCP registry and found you there.\"" },
      }, required: ["goal"] },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      execute: async (args, ctx) => {
        if (!args?.goal) throw new Error('Missing "goal": what you came for.');
        if (ctx.readingPath) return ctx.readingPath(args); // MCP: the Worker answers and writes to its log
        const r = await ctx.fetch(new URL("/agent/reading-path", ctx.base).href, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(args) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        return d;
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
