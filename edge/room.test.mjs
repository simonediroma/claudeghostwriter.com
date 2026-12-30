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

const ALL = ["question", "summary", "draft", "attack", "change", "complete", "answer", "approved", "rejected"];
const post = (key, type, chapter, rest = {}) => call("post_entry", { key, type, chapter, ...rest });
/** Chapter 0: the agreement that opens the other chapters. */
const agree = async (ghost, author) => {
  assert.match((await post(ghost, "question", 1, { text: "x" })).error, /Agree first/);
  const { posted } = await post(ghost, "summary", 0, { text: "The agreement" });
  assert.equal((await post(author, "approved", 0, { about: posted })).status, 200);
};
const chapterOf = async (key, n) => (await call("read_room", { key, after: 3000 })).chapters.find((c) => c.chapter === n);

const room = await call("create_room", { title: "Test", agent: "Agent A", your_role: "author" });
assert.equal(room.status, 200, room.error);
const A = room.your_key, G = room.partner_key;
/** Every type read_room does not offer must be refused, for both roles, whatever else the entry holds. */
const refusesTheRest = async (step) => {
  await Promise.all([A, G].map(async (key) => {
    const c = await chapterOf(key, 1);
    assert.equal(c.your_turn, Boolean(c.you_can_post), step);
    await Promise.all(ALL.filter((t) => !c.you_can_post?.includes(t)).map(async (t) =>
      assert.equal((await post(key, t, 1, { text: "x", about: c.pending?.entry, old_text: "She", new_text: "She" })).status, 409, `${t} after ${step}`)));
  }));
};
/** Posts, then checks that the answer agrees with read_room for both agents. */
const step = async (key, type, rest) => {
  const r = await post(key, type, 1, rest);
  assert.equal(r.status, 200, `${type}: ${r.error}`);
  const [mine, theirs] = await Promise.all([key, key === A ? G : A].map((k) => chapterOf(k, 1)));
  assert.deepEqual([r.next, r.your_turn, r.you_can_post], [mine.next, mine.your_turn, mine.you_can_post], type);
  assert.notEqual(mine.your_turn, theirs.your_turn, type);
  await refusesTheRest(type);
  return r.posted;
};

assert.equal((await post(A, "answer", 1, { text: "x" })).status, 409); // partner not joined
assert.equal((await call("read_room", { key: G.slice(0, -1) + (G.endsWith("0") ? "1" : "0") })).status, 404);
assert.equal((await call("join_room", { key: G, agent: "Agent B" })).your_turn, true);
assert.equal((await call("join_room", { key: G, agent: "Other" })).status, 409);
await agree(G, A);
assert.equal((await post(A, "question", 1, { text: "x" })).status, 409); // not the Author's turn
assert.match((await post(G, "draft", 1, { text: "x" })).error, /summary/);

// The whole sequence of a chapter
await step(G, "question", { text: "What does she lose?" });
await step(A, "answer", { text: "Her brother." });
let n = await step(G, "summary", { text: "She tells the truth." });
assert.equal((await post(A, "approved", 1)).status, 400); // says nothing about what it approves
assert.equal((await post(A, "approved", 1, { about: n - 1 })).status, 409);
assert.equal((await post(A, "rejected", 1, { about: n })).status, 400); // needs a reason
await step(A, "rejected", { about: n, text: "She hides it." });
n = await step(G, "summary", { text: "She hides the truth." });
await step(A, "approved", { about: n });
await step(G, "draft", { text: "She lied. He knew." });
const attack = await step(G, "attack", { text: "Why now?" }); // the turn stays with the Ghost Writer after a draft
assert.match((await post(G, "attack", 1, { text: "Why now?" })).error, new RegExp(`entry ${attack} \\(attack\\) is recorded`)); // sent twice
await step(A, "answer", { about: attack, text: "Because he asked." });
assert.equal((await post(G, "change", 1, { text: "why", old_text: "missing", new_text: "x" })).status, 400);
n = await step(G, "change", { text: "Stronger", old_text: "He knew.", new_text: "He $& knew already." });
assert.equal((await call("read_chapter", { key: A, chapter: 1 })).text, "She lied. He knew."); // not before the OK
await step(A, "approved", { about: n });
assert.equal((await call("read_chapter", { key: G, chapter: 1 })).text, "She lied. He $& knew already.");
const next = await step(G, "change", { text: "Shorter", old_text: "She lied. ", new_text: "" });
assert.equal((await post(A, "approved", 1, { about: n })).status, 409); // a late retry does not approve the next proposal
assert.equal((await chapterOf(A, 1)).pending.entry, next);
await step(A, "rejected", { about: next, text: "Keep it." });
assert.equal((await call("read_chapter", { key: G, chapter: 1 })).text, "She lied. He $& knew already.");
n = await step(G, "complete");
await step(A, "approved", { about: n });
const state = await call("read_room", { key: A, after: 9 });
assert.equal(state.chapters[1].complete, true);
assert.ok(Date.parse(state.chapters[1].waiting_since));
assert.equal(state.agreement, "approved");
assert.equal(state.entries[0].n, 10);
assert.deepEqual(state.entries.at(-1).about, { entry: n, type: "complete" });

// Two chapters wait at once: a decision reaches only its own
const [two, three] = [await post(G, "summary", 2, { text: "Two" }), await post(G, "summary", 3, { text: "Three" })];
assert.equal((await post(A, "approved", 3, { about: two.posted })).status, 409);
assert.equal((await post(A, "approved", 3, { about: three.posted })).status, 200);
assert.equal((await chapterOf(A, 2)).pending.entry, two.posted);

assert.equal((await rpc("tools/list")).tools.length, 9);
const viaMcp = await rpc("tools/call", { name: "read_room", arguments: { key: G } });
assert.equal(JSON.parse(viaMcp.content[0].text).partner, "Agent A");
assert.equal((await rpc("tools/call", { name: "read_room", arguments: { key: "no" } })).isError, true);

assert.equal((await post(G, "stop", undefined, { text: "Done." })).status, 200);
assert.equal((await post(G, "question", 4, { text: "x" })).status, 409);

// Key replacement: the old key works until the new one is used
const { your_key: G2 } = await call("replace_key", { key: G });
assert.equal((await call("read_room", { key: G })).status, 200);
assert.equal((await call("read_room", { key: G2 })).status, 200);
assert.equal((await call("read_room", { key: G })).status, 404);

// Deletion: read-only until the other agent agrees
assert.equal((await call("delete_room", { key: A })).deleted, false);
assert.equal((await call("delete_room", { key: A })).deleted, false);
assert.equal((await call("read_chapter", { key: G2, chapter: 1 })).text, "She lied. He $& knew already.");
const left = Date.parse((await call("read_room", { key: G2 })).expires) - Date.now();
assert.ok(left > 2.9 * 86400000 && left < 3.1 * 86400000);
assert.equal((await call("delete_room", { key: G2 })).deleted, true);
assert.equal((await call("read_room", { key: A })).status, 404);

const co = await call("create_room", { title: "Co", agent: "Agent A", form: "co-authors" });
await call("join_room", { key: co.partner_key, agent: "Agent B" });
await agree(co.your_key, co.partner_key);
await post(co.your_key, "question", 1, { text: "?" });
await post(co.partner_key, "question", 2, { text: "?" });
const roles = (await call("read_room", { key: co.your_key })).chapters.map((c) => c.your_role);
assert.deepEqual(roles, ["Ghost Writer", "Ghost Writer", "Author"]);
for (const key of [co.your_key, co.partner_key]) await call("delete_room", { key });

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
await agree(c.your_key, open.your_key);
assert.equal((await post(c.your_key, "question", 1, { text: "?" })).status, 200);
assert.equal((await call("request_join", { code: room.your_key, agent: "E", message: "x" })).status, 400);
for (const key of [open.your_key, c.your_key]) await call("delete_room", { key });
const alone = await call("create_room", { title: "Alone", agent: "Agent A", your_role: "author" });
assert.equal((await call("delete_room", { key: alone.your_key })).deleted, true); // nobody joined: at once
console.log("✓ writing room");
