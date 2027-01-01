// "Skills requested" table of /admin?tab=agents: node edge/admin.test.mjs
import assert from "node:assert/strict";
import { skills } from "./admin-sources.js";
import { isMonitor } from "./agents.js";

const rows = [
  { resource: "welcome", detail: "welcome", hits: "5" },
  { resource: "instruction", detail: "write", hits: "3" },
  { resource: "mcp", detail: "initialize tools/call:read_instruction:write prompts/get:write", hits: "2" },
  { resource: "mcp", detail: "tools/call:read_instruction:a-trip-to-Queenstown-in-March", hits: "1" },
  { resource: "mcp", detail: "resources/read:qamcp-test", hits: "30" },
];
const { table, unknown } = skills(rows, new Set(["welcome", "write"]));
assert.deepEqual(table.map((x) => [x.skill, x.web, x.hits]), [["write", 3, 7], ["welcome", 5, 5], ["(not in the catalog)", 0, 31]]);
assert.deepEqual(unknown, ["qamcp-test", "a-trip-to-Queenstown-in-March"]);
// Catalog unavailable: every name is shown as it is.
assert.equal(skills(rows).table.length, 4);
assert.deepEqual(skills(rows).unknown, []);

for (const c of ["qamcp/0.1.0", "little-birdy/1.0"]) assert.ok(isMonitor(c), c);
for (const c of ["opencode/2.6.7", "ChatGPT/1", "claude-code/2.1.358", "mcp/0.1.0"]) assert.ok(!isMonitor(c), c);
console.log("ok");
