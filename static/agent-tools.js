/**
 * Ghost Writer tools for AI agents — one definition used two ways:
 *  - WebMCP in the browser (document.modelContext.registerTool), loaded by every page;
 *  - remote MCP server https://claudeghostwriter.com/mcp (edge/worker.js imports this file).
 * The skills are the method: any capable LLM can write a book by following them, on any platform.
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
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error("Invalid skill name");
  return get(ctx, `/.well-known/agent-skills/${name}/SKILL.md`);
}
const pagePath = (p) => {
  const path = "/" + String(p || "").replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "").replace(/index\.(md|html)$/, "");
  if (path.includes("..")) throw new Error("Invalid path");
  return (path.endsWith("/") ? path : path + "/") + "index.md";
};

export const site = {
  info: {
    name: "claude-ghost-writer",
    title: "Ghost Writer — write a book with any agent",
    version: "1.0.0",
    instructions:
      "Ghost Writer is a method for writing a whole book with an LLM in the author's voice: ask before writing, draft, " +
      "demolish (hostile critique), integrate. The method lives in skills, usable by any agent on any platform. " +
      "Start with the prompt/skill 'ghost-writer' (get_skill), download the project template (get_project_template), " +
      "then run the ghost-writer-* skills in the order it gives. Load a skill only when you need it. " +
      "Gallery submissions (skill ghost-writer-gallery) are always reviewed by hand.",
  },
  skills,
  skillText,
  tools: [
    {
      name: "list_skills",
      title: "List Ghost Writer skills",
      description: "List the Ghost Writer skills (name, description, url). 'ghost-writer' is the entry point; the others are the steps of writing a book.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: async (_a, ctx) => (await skills(ctx)).map(({ name, description, url }) => ({ name, description, url: new URL(url, ctx.base).href })),
    },
    {
      name: "get_skill",
      title: "Read a skill",
      description: "Read the full instructions of a Ghost Writer skill (Markdown) and follow them. Start with 'ghost-writer'.",
      inputSchema: { type: "object", properties: { name: { type: "string", description: "Skill name, e.g. ghost-writer, ghost-writer-wizard, ghost-writer-chapter" } }, required: ["name"] },
      annotations: { readOnlyHint: true },
      execute: async ({ name }, ctx) => skillText(name, ctx),
    },
    {
      name: "get_project_template",
      title: "Get the book project template",
      description: "Files of a new book project (path, url, digest): download each into an empty folder named after the book. With include_content=true, the file contents are returned too.",
      inputSchema: { type: "object", properties: { include_content: { type: "boolean", description: "Return file contents as well (default false)" } } },
      annotations: { readOnlyHint: true },
      execute: async ({ include_content }, ctx) => {
        const t = await get(ctx, "/.well-known/agent-skills/ghost-writer/template.json", "json");
        if (include_content) for (const f of t.files) f.content = await get(ctx, f.url);
        return t;
      },
    },
    {
      name: "search_site",
      title: "Search guides and gallery",
      description: "Search the guides, the KDP pack and the gallery of claudeghostwriter.com. Returns the best matching sections in Markdown.",
      inputSchema: { type: "object", properties: { query: { type: "string", description: "Keywords or a question" }, limit: { type: "integer", minimum: 1, maximum: 10 } }, required: ["query"] },
      annotations: { readOnlyHint: true },
      execute: async ({ query, limit = 3 }, ctx) => {
        const sections = (await get(ctx, "/llms-full.txt")).split(/\n---\n/);
        const terms = String(query || "").toLowerCase().split(/\W+/u).filter((w) => w.length > 2);
        const scored = sections.map((s) => {
          const low = s.toLowerCase();
          const title = (s.match(/^#\s+(.+)$/m) || [])[1] || "";
          const score = terms.reduce((n, t) => n + low.split(t).length - 1 + (title.toLowerCase().includes(t) ? 5 : 0), 0);
          return { score, title, source: (s.match(/^Source:\s*(\S+)/m) || [])[1] || ctx.base + "/", text: s.trim().slice(0, 4000) };
        }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
        return scored.length ? scored : `No results for "${query}". Try list_skills or get_page("/guides/").`;
      },
    },
    {
      name: "get_page",
      title: "Read a page",
      description: "Read any page of claudeghostwriter.com as Markdown, e.g. '/', '/guides/', '/guides/how-to-start-your-book/', '/books/', '/kdp-ready-pack/'.",
      inputSchema: { type: "object", properties: { path: { type: "string", description: "Page path or URL" } }, required: ["path"] },
      annotations: { readOnlyHint: true },
      execute: async ({ path }, ctx) => get(ctx, pagePath(path)),
    },
  ],
};

/** WebMCP: register the tools in the browser (document.modelContext, or navigator.modelContext in older builds). */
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
