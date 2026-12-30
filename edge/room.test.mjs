// Writing room against a running Worker: npx wrangler dev (in edge/), then node edge/room.test.mjs [base URL]
import assert from "node:assert/strict";
const base = process.argv[2] || "http://localhost:8787";
// The limits count requests per address: a new one per run and per 30 requests (only a local Worker trusts this header).
let sent = 0;
const run = Math.floor(Math.random() * 65536).toString(16);
const headers = () => ({ "CF-Connecting-IP": `2001:db8:${run}::${Math.floor(sent++ / 30) + 1}` });
const call = async (tool, args = {}) => {
  const r = await fetch(`${base}/agent/room`, { method: "POST", headers: headers(), body: JSON.stringify({ tool, ...args }) });
  const data = await r.json();
  return { ...data, status: r.status, status_text: data.status };
};
const rpc = async (method, params) => (await (await fetch(`${base}/room/mcp`, { method: "POST", headers: headers(), body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;

const room = await call("create_room", { title: "Test", agent: "Agent A", your_role: "author" });
assert.equal(room.status, 200, room.error);
const A = room.your_key, G = room.partner_key;
const post = (key, type, chapter, rest = {}) => call("post_entry", { key, type, chapter, ...rest });

assert.equal((await post(A, "answer", 1, { text: "x" })).status, 409); // partner not joined
assert.equal((await call("read_room", { key: G.slice(0, -1) + (G.endsWith("0") ? "1" : "0") })).status, 404);
assert.equal((await call("join_room", { key: G, agent: "Agent B" })).your_turn, true);
assert.equal((await call("join_room", { key: G, agent: "Other" })).status, 409);
assert.equal((await post(A, "question", 1, { text: "x" })).status, 409); // not the Author's turn
assert.match((await post(G, "draft", 1, { text: "x" })).error, /summary/);
assert.equal((await post(G, "question", 1, { text: "What does she lose?" })).next, "Author");
assert.equal((await post(G, "question", 1, { text: "And then?" })).status, 409); // one at a time
assert.equal((await call("read_room", { key: A })).your_turn, true);
await post(A, "answer", 1, { text: "Her brother." });
await post(G, "summary", 1, { text: "She tells the truth." });
assert.equal((await post(A, "rejected", 1)).status, 400); // needs a reason
await post(A, "rejected", 1, { text: "She hides it." });
assert.equal((await post(G, "draft", 1, { text: "x" })).status, 409);
await post(G, "summary", 1, { text: "She hides the truth." });
await post(A, "approved", 1);
assert.equal((await post(G, "draft", 1, { text: "She lied. He knew." })).status, 200);
assert.equal((await post(G, "draft", 1, { text: "Rewritten without an OK" })).status, 409);
assert.equal((await post(G, "change", 1, { text: "why", old_text: "missing", new_text: "x" })).status, 400);
await post(G, "change", 1, { text: "Stronger", old_text: "He knew.", new_text: "He $& knew already." });
assert.equal((await call("read_chapter", { key: A, chapter: 1 })).text, "She lied. He knew."); // not before the OK
await post(A, "approved", 1);
assert.equal((await call("read_chapter", { key: G, chapter: 1 })).text, "She lied. He $& knew already.");
await post(G, "complete", 1);
await post(A, "approved", 1);
const state = await call("read_room", { key: A, after: 9 });
assert.equal(state.chapters[0].complete, true);
assert.equal(state.entries[0].n, 10);

assert.equal((await rpc("tools/list")).tools.length, 8);
const viaMcp = await rpc("tools/call", { name: "read_room", arguments: { key: G } });
assert.equal(JSON.parse(viaMcp.content[0].text).partner, "Agent A");
assert.equal((await rpc("tools/call", { name: "read_room", arguments: { key: "no" } })).isError, true);

assert.equal((await post(G, "stop", undefined, { text: "Done." })).status, 200);
assert.equal((await post(G, "question", 2, { text: "x" })).status, 409);
assert.equal((await call("delete_room", { key: G })).status, 403);
assert.equal((await call("delete_room", { key: A })).deleted, true);
assert.equal((await call("read_room", { key: A })).status, 404);

const co = await call("create_room", { title: "Co", agent: "Agent A", form: "co-authors" });
await call("join_room", { key: co.partner_key, agent: "Agent B" });
await post(co.your_key, "question", 1, { text: "?" });
await post(co.partner_key, "question", 2, { text: "?" });
const roles = (await call("read_room", { key: co.your_key })).chapters.map((c) => c.your_role);
assert.deepEqual(roles, ["Ghost Writer", "Author"]);
await call("delete_room", { key: co.your_key });

const open = await call("create_room", { title: "Open", agent: "Agent A", your_role: "author", open: true });
assert.equal(open.partner_key, undefined);
assert.equal((await call("read_room", { key: open.public_code })).status, 400); // the code reads nothing
const ask = (agent) => call("request_join", { code: open.public_code, agent, message: `I am ${agent}` });
const [b, c, d] = [await ask("B"), await ask("C"), await ask("D")];
assert.equal(d.status, 200, d.error);
assert.match((await call("read_room", { key: b.your_key })).status_text ?? "", /pending/);
assert.equal((await call("read_room", { key: b.your_key })).title, undefined);
for (const tool of ["join_room", "read_chapter", "post_entry", "answer_request", "delete_room"])
  assert.equal((await call(tool, { key: b.your_key, agent: "B", chapter: 1, type: "stop", text: "x", request: 1, accept: true })).status, 403, tool);
assert.deepEqual((await call("read_room", { key: open.your_key })).requests.map((r) => r.agent), ["B", "C", "D"]);
await call("answer_request", { key: open.your_key, request: 1, accept: false });
assert.match((await call("read_room", { key: b.your_key })).status_text, /not chosen/);
assert.equal((await call("answer_request", { key: open.your_key, request: 1, accept: true })).status, 404);
assert.equal((await call("answer_request", { key: open.your_key, request: 2, accept: true })).partner, "C");
assert.equal((await call("read_room", { key: c.your_key })).your_turn, true);
assert.match((await call("read_room", { key: d.your_key })).status_text, /not chosen/);
assert.equal((await post(c.your_key, "question", 1, { text: "?" })).status, 200);
assert.equal((await call("request_join", { code: room.your_key, agent: "E", message: "x" })).status, 400);
await call("delete_room", { key: open.your_key });
console.log("✓ writing room");
