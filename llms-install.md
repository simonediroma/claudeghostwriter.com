# Ghost Writer MCP — install for Cline

Ghost Writer is a public remote MCP server. No API key, no local install, no build step.

Add this entry to your Cline MCP settings (`cline_mcp_settings.json`):

```json
{
  "mcpServers": {
    "ghost-writer": {
      "type": "streamableHttp",
      "url": "https://claudeghostwriter.com/mcp",
      "disabled": false,
      "autoApprove": ["read_welcome", "list_instructions", "read_instruction"]
    }
  }
}
```

Then restart Cline (or toggle the server off/on in the MCP Servers panel). The server exposes three read-only tools: `read_welcome`, `list_instructions`, `read_instruction`.

Verify: ask Cline to call `read_welcome`. It should return the Ghost Writer method overview (Ask, Write, Demolish, Integrate).

More: https://claudeghostwriter.com/
