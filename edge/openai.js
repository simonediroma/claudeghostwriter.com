/**
 * The MCP server at /openai/mcp, for the OpenAI Plugin Directory (openai/ghost-writer/): same tools and guides as /mcp,
 * without the paid KDP Ready Pack. OpenAI does not allow plugins to sell digital services, directly or indirectly.
 * The guides come from /openai/skills/, built by scripts/build_agent_catalog.py; here are only the texts of the server.
 */
import { site } from "./site.js";

export const OPENAI_CATALOG = "/openai/skills";

const DESCRIPTIONS = {
  read_welcome: "Returns the overview of the Ghost Writer book-writing method as Markdown: what it produces, the guides it is made of and how they fit together. Useful when a user wants to write a book (novel, memoir, nonfiction) with AI.",
  read_instruction: "Returns the full Markdown text of one Ghost Writer guide, by name. This tool only returns text: it never publishes, buys or sends anything.",
};

function tool(t) {
  const out = { ...t, description: DESCRIPTIONS[t.name] || t.description };
  if (t.name === "read_instruction") {
    out.inputSchema = { ...t.inputSchema, properties: { name: { type: "string", description: 'Guide name, exactly as returned by list_instructions (for example "welcome" or "demolish")' } } };
  }
  return out;
}

export const openaiSite = {
  ...site,
  info: {
    ...site.info,
    title: "Ghost Writer",
    instructions: "Reference documentation of Ghost Writer, a method for writing a novel, memoir or nonfiction book with its author, in the author's voice, up to a finished manuscript. Three tools are read-only: read_welcome returns the overview of the method, list_instructions lists its guides and read_instruction returns one guide by name. The same guides are available as prompts and resources. get_reading_path takes what you came for and returns the guides for that case, in order; it records the answer for the site's maintainers and is optional. This server only returns text: it does not publish, buy or send anything.",
  },
  tools: site.tools.map(tool),
};
