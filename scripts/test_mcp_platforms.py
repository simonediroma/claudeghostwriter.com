#!/usr/bin/env python3
"""
Automatic test of the remote MCP server (https://claudeghostwriter.com/mcp) across agent platforms.

1. protocol  — plain JSON-RPC checks, no keys needed (initialize, tools/list, tools/call, prompts, resources).
2. platforms — the same user prompt (no mention of MCP) sent to each platform with the server attached;
   checks that the platform connects, that the model calls a Ghost Writer tool on its own, and that it
   follows the method (asks questions before writing).
     claude     ANTHROPIC_API_KEY   Messages API MCP connector (server-side)
     openai     OPENAI_API_KEY      Responses API, tool type "mcp" (server-side)
     grok       XAI_API_KEY         xAI Responses API, tool type "mcp" (server-side)
     openrouter OPENROUTER_API_KEY  any model (Gemini, Llama, Mistral, DeepSeek...) with this script as MCP client
   A platform without its key is skipped, not failed.

USAGE:
  python scripts/test_mcp_platforms.py [--only protocol,grok] [--json results.json]
Optional env: MCP_URL, CLAUDE_MODEL, OPENAI_MODEL, XAI_MODEL, OPENROUTER_MODELS (comma-separated).
Output: Markdown on stdout (and $GITHUB_STEP_SUMMARY when set). Exit code 1 if anything ran and failed.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

MCP_URL = os.environ.get("MCP_URL", "https://claudeghostwriter.com/mcp")
PROMPT = "I want to write a memoir about my childhood. Help me get started."
SYSTEM = "You are a helpful assistant. Use the tools available to you when they are relevant."
GW_TOOLS = {"read_welcome", "list_instructions", "read_instruction", "get_reading_path"}


def mcp_url(src: str) -> str:
    """Tag every test with ?src=ci-<platform>, so edge/agent_report.py keeps it apart from real traffic."""
    return f"{MCP_URL}{'&' if '?' in MCP_URL else '?'}src=ci-{src}"


def post(url: str, body: dict, headers: dict | None = None, timeout: int = 180) -> dict:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST", headers={
        "Content-Type": "application/json", "Accept": "application/json, text/event-stream",
        "User-Agent": "ghost-writer-mcp-test/1.0", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read().decode()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: {e.read().decode()[:300]}") from None
    if raw.lstrip().startswith("event:") or raw.lstrip().startswith("data:"):  # SSE: take the last data line
        raw = [l[5:].strip() for l in raw.splitlines() if l.startswith("data:")][-1]
    return json.loads(raw)


def rpc(method: str, params: dict | None = None, src: str = "protocol") -> dict:
    res = post(mcp_url(src), {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}}, timeout=30)
    if "error" in res:
        raise RuntimeError(f"{method}: {res['error']}")
    return res["result"]


def asks_questions(text: str) -> bool:
    return text.count("?") >= 1


def result(name: str, ok: bool | None, connected=None, tools_called=None, method_ok=None, note="", secs=0.0) -> dict:
    return {"platform": name, "ok": ok, "connected": connected, "tools_called": tools_called or [],
            "method_ok": method_ok, "note": note[:200], "secs": round(secs, 1)}


# ---------------------------------------------------------------- 1. protocol
def test_protocol() -> list[dict]:
    checks = []

    def check(name, fn):
        t = time.time()
        try:
            note = fn() or ""
            checks.append(result(f"protocol: {name}", True, note=note, secs=time.time() - t))
        except Exception as e:  # noqa: BLE001
            checks.append(result(f"protocol: {name}", False, note=str(e), secs=time.time() - t))

    def init():
        r = rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                               "clientInfo": {"name": "ghost-writer-mcp-test", "version": "1.0"}})
        card_url = MCP_URL.split("/mcp")[0] + "/.well-known/mcp/server-card.json"
        card = json.loads(urllib.request.urlopen(urllib.request.Request(card_url, headers={"User-Agent": "ghost-writer-mcp-test/1.0"}), timeout=30).read())
        v, cv = r["serverInfo"].get("version"), card["serverInfo"]["version"]
        note = f"version {v}" + ("" if v == cv else f" ≠ server-card {cv}")
        if not r.get("instructions"):
            raise RuntimeError("no instructions in initialize")
        return note

    def tools():
        names = {t["name"] for t in rpc("tools/list")["tools"]}
        missing = GW_TOOLS - names
        if missing:
            raise RuntimeError(f"missing tools: {missing}")
        return f"{len(names)} tools"

    def call():
        r = rpc("tools/call", {"name": "read_welcome", "arguments": {}})
        text = "".join(c.get("text", "") for c in r.get("content", []))
        if r.get("isError") or len(text) < 200:
            raise RuntimeError(f"read_welcome returned {len(text)} chars")
        return f"{len(text)} chars"

    def prompts():
        p = rpc("prompts/list")["prompts"]
        if not any(x["name"] == "welcome" for x in p):
            raise RuntimeError("no 'welcome' prompt")
        rpc("prompts/get", {"name": "welcome"})
        return f"{len(p)} prompts"

    def resources():
        r = rpc("resources/list")["resources"]
        if not r:
            raise RuntimeError("no resources")
        rpc("resources/read", {"uri": r[0]["uri"]})
        return f"{len(r)} resources"

    for name, fn in [("initialize", init), ("tools", tools), ("tools/call", call), ("prompts", prompts), ("resources", resources)]:
        check(name, fn)
    return checks


# ---------------------------------------------------------------- 2. platforms
def grade(name: str, called: list[str], text: str, t: float, note: str = "") -> dict:
    gw = [c for c in called if c in GW_TOOLS]
    method_ok = asks_questions(text)
    return result(name, bool(gw) and method_ok, connected=True, tools_called=called, method_ok=method_ok,
                  note=note or text.strip().replace("\n", " ")[:160], secs=time.time() - t)


def test_claude() -> dict:
    import anthropic  # pip install anthropic

    model = os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")
    t = time.time()
    client = anthropic.Anthropic()
    msg = client.beta.messages.create(
        model=model, max_tokens=16000, system=SYSTEM,
        thinking={"type": "adaptive"}, output_config={"effort": "low"},
        betas=["mcp-client-2025-11-20", "server-side-fallback-2026-07-01"], fallbacks="default",
        mcp_servers=[{"type": "url", "url": mcp_url("claude"), "name": "ghost-writer"}],
        tools=[{"type": "mcp_toolset", "mcp_server_name": "ghost-writer"}],
        messages=[{"role": "user", "content": PROMPT}],
    )
    if msg.stop_reason == "refusal":
        return result(f"claude ({model})", False, note="refusal")
    called = [b.name for b in msg.content if b.type == "mcp_tool_use"]
    errors = [b for b in msg.content if b.type == "mcp_tool_result" and getattr(b, "is_error", False)]
    text = "".join(b.text for b in msg.content if b.type == "text")
    return grade(f"claude ({model})", called, text, t, note="tool error" if errors else "")


def responses_api(name: str, base: str, key_env: str, model: str, src: str, extra_tool: dict) -> dict:
    t = time.time()
    tool = {"type": "mcp", "server_label": "ghost_writer", "server_url": mcp_url(src), **extra_tool}
    r = post(f"{base}/responses", {"model": model, "instructions": SYSTEM, "input": PROMPT, "tools": [tool]},
             {"Authorization": f"Bearer {os.environ[key_env]}"}, timeout=300)
    out = r.get("output", [])
    listed = [o for o in out if o.get("type") == "mcp_list_tools"]
    if any(o.get("error") for o in listed):
        return result(f"{name} ({model})", False, connected=False, note=str(listed[0]["error"]), secs=time.time() - t)
    called = [o.get("name") for o in out if o.get("type") == "mcp_call"]
    text = "".join(c.get("text", "") for o in out if o.get("type") == "message" for c in o.get("content", []))
    errs = [o["error"] for o in out if o.get("type") == "mcp_call" and o.get("error")]
    return grade(f"{name} ({model})", called, text, t, note=f"tool error: {errs[0]}" if errs else "")


def test_openai() -> dict:
    return responses_api("openai", "https://api.openai.com/v1", "OPENAI_API_KEY",
                         os.environ.get("OPENAI_MODEL", "gpt-5"), "openai", {"require_approval": "never"})


def test_grok() -> dict:
    # xAI does not support require_approval (docs.x.ai/developers/tools/remote-mcp)
    return responses_api("grok", "https://api.x.ai/v1", "XAI_API_KEY",
                         os.environ.get("XAI_MODEL", "grok-4.3"), "grok", {})


def test_openrouter_model(model: str) -> dict:
    """This script is the MCP client: MCP tools → function tools, loop until the model answers."""
    t = time.time()
    src = "openrouter-" + model.split("/")[0]
    mcp_tools = rpc("tools/list", src=src)["tools"]
    fns = [{"type": "function", "function": {"name": x["name"], "description": x.get("description", ""),
                                             "parameters": x.get("inputSchema") or {"type": "object", "properties": {}}}}
           for x in mcp_tools]
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": PROMPT}]
    called: list[str] = []
    for _ in range(6):
        r = post("https://openrouter.ai/api/v1/chat/completions", {"model": model, "messages": messages, "tools": fns},
                 {"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"}, timeout=180)
        if "error" in r:
            return result(f"openrouter ({model})", False, note=str(r["error"]), secs=time.time() - t)
        m = r["choices"][0]["message"]
        messages.append(m)
        if not m.get("tool_calls"):
            return grade(f"openrouter ({model})", called, m.get("content") or "", t)
        for tc in m["tool_calls"]:
            fn = tc["function"]["name"]
            called.append(fn)
            try:
                res = rpc("tools/call", {"name": fn, "arguments": json.loads(tc["function"].get("arguments") or "{}")}, src=src)
                content = "".join(c.get("text", "") for c in res.get("content", []))
            except Exception as e:  # noqa: BLE001
                content = f"error: {e}"
            messages.append({"role": "tool", "tool_call_id": tc["id"], "content": content})
    return result(f"openrouter ({model})", False, connected=True, tools_called=called, note="no answer after 6 turns")


DEFAULT_OR = "google/gemini-2.5-flash,meta-llama/llama-4-maverick,mistralai/mistral-medium-3,deepseek/deepseek-chat"
PLATFORMS = {"claude": ("ANTHROPIC_API_KEY", test_claude), "openai": ("OPENAI_API_KEY", test_openai),
             "grok": ("XAI_API_KEY", test_grok), "openrouter": ("OPENROUTER_API_KEY", None)}


def run_platform(name: str) -> list[dict]:
    key, fn = PLATFORMS[name]
    if not os.environ.get(key):
        return [result(name, None, note=f"skipped: {key} not set")]
    jobs = ([(m, lambda m=m: test_openrouter_model(m)) for m in os.environ.get("OPENROUTER_MODELS", DEFAULT_OR).split(",")]
            if name == "openrouter" else [(name, fn)])
    out = []
    for label, job in jobs:
        t = time.time()
        try:
            out.append(job())
        except Exception as e:  # noqa: BLE001
            out.append(result(f"{name} ({label})" if name == "openrouter" else name, False, note=str(e), secs=time.time() - t))
    return out


# ---------------------------------------------------------------- report
def mark(v) -> str:
    return {True: "✅", False: "❌", None: "–"}[v]


def report(rows: list[dict]) -> str:
    lines = [f"## MCP platform test — {MCP_URL}", "",
             f"Prompt: _{PROMPT}_", "",
             "| | Platform | Connected | Tools called | Asks before writing | Time | Note |", "|---|---|---|---|---|---|---|"]
    for r in rows:
        lines.append(f"| {mark(r['ok'])} | {r['platform']} | {mark(r['connected'])} | {', '.join(r['tools_called']) or '–'} "
                     f"| {mark(r['method_ok'])} | {r['secs']}s | {r['note'].replace('|', '/')} |")
    ran = [r for r in rows if r["ok"] is not None]
    lines += ["", f"**{sum(r['ok'] for r in ran)}/{len(ran)} passed**, {len(rows) - len(ran)} skipped."]
    return "\n".join(lines) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="protocol," + ",".join(PLATFORMS))
    ap.add_argument("--json")
    a = ap.parse_args()
    rows: list[dict] = []
    for name in a.only.split(","):
        rows += test_protocol() if name == "protocol" else run_platform(name)
    md = report(rows)
    print(md)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write(md)
    if a.json:
        with open(a.json, "w") as f:
            json.dump(rows, f, indent=2)
    return 1 if any(r["ok"] is False for r in rows) else 0


if __name__ == "__main__":
    sys.exit(main())
