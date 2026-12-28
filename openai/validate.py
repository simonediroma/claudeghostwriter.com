#!/usr/bin/env python3
"""
Check the OpenAI plugin package in openai/ghost-writer/ and, on request, build its ZIP. No login, nothing is sent.

  python3 openai/validate.py                 local checks
  python3 openai/validate.py --live          also the public URLs and the MCP server (read-only)
  python3 openai/validate.py --zip OUT.zip   also build the ZIP (README.md stays out) and check it

ERROR = wrong. PENDING = waiting for a person (identity, video, token, approval). WARNING = worth knowing.
Exit code 1 with errors, 2 with only pending items, 0 when ready to submit.
Rules: https://developers.openai.com/plugins/deploy/submission and .../submission-errors, read on 2026-12-28.
"""
import argparse, hashlib, json, re, struct, sys, unicodedata, urllib.error, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "ghost-writer"
SCHEMA = "https://agent-plugins.org/schemas/1.0.0/"
CATEGORIES = {"Productivity", "Creativity", "Developer Tools", "Business & Operations", "Data & Analytics", "Communication",
              "Education & Research", "Security", "Finance", "Healthcare", "Travel", "Entertainment", "Other"}
HINTS = ("readOnlyHint", "destructiveHint", "openWorldHint")
PAID = re.compile(r"ready.pack|checkout|\bpaid\b|\bpaying\b|\bpayment|link wallet|stripe|\bUSD\b", re.I)
ORIGIN = re.compile(r"https?://[^/]+")
SECRETS = re.compile(r"sk-[A-Za-z0-9_-]{16,}|ghp_\w{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|Bearer [A-Za-z0-9._-]{20,}")
errors, pending, warnings = [], [], []


def check(ok, message):
    if not ok:
        errors.append(message)
    return bool(ok)


def text(value, name, limit, one_line=True):
    if not check(isinstance(value, str) and value.strip(), f"{name}: missing or empty"):
        return
    check(len(value) <= limit, f"{name}: {len(value)} characters, max {limit}")
    check(not (one_line and "\n" in value), f"{name}: must be one line")
    if re.match(r"^\[[^\]]+\]$", value):
        pending.append(f"{name}: placeholder {value}")


def https(value, name, limit):
    check(isinstance(value, str) and re.match(r"^https://[^\s@]+$", value) and len(value) <= limit, f"{name}: needs an HTTPS URL, max {limit}")


def contrast(a, b):
    def lum(h):
        c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def icon(path, name):
    if not check(isinstance(path, str) and path.startswith("./") and ".." not in path, f"{name}: path must start with ./"):
        return
    f = ROOT / path
    if not check(f.is_file(), f"{name}: {path} not found"):
        return
    data = f.read_bytes()
    if not check(data[:8] == b"\x89PNG\r\n\x1a\n", f"{name}: this script checks only PNG files"):
        return
    w, h = struct.unpack(">II", data[16:24])
    check(w == h and 48 <= w <= 4096 and len(data) <= 5 * 2**20, f"{name}: {w}x{h}, {len(data)} bytes; needs a square of 48-4096 px, max 5 MiB")


def manifest():
    m = json.loads((ROOT / "plugin.json").read_text(encoding="utf-8"))
    check(m.get("$schema") == SCHEMA + "plugin.schema.json", "plugin.json: wrong $schema")
    check(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", m.get("name", "")) and len(m["name"]) <= 64, "name: lowercase letters, digits and single hyphens, max 64")
    check(re.fullmatch(r"\d+\.\d+\.\d+", m.get("version", "")), "version: must be semantic, such as 1.0.0")
    text(m.get("description"), "description", 1024, one_line=False)
    author = m.get("author", {})
    text(author.get("name"), "author.name", 120)
    text(author.get("email"), "author.email", 320)
    https(author.get("url"), "author.url", 2048)
    https(m.get("homepage"), "homepage", 2048)
    https(m.get("repository"), "repository", 2048)
    check(len(m.get("keywords", [])) <= 25, "keywords: max 25")

    ext = m["extensions"]["com.openai"]
    check(not {"apps", "hooks"} & set(ext), "extensions: apps and hooks are not allowed here")
    i = ext["interface"]
    for key, limit in (("displayName", 30), ("shortDescription", 30), ("developerName", 80)):
        text(i.get(key), key, limit)
    text(i.get("longDescription"), "longDescription", 4000, one_line=False)
    check(i.get("category") in CATEGORIES, f"category: {i.get('category')!r} is not in the list")
    check(len(i.get("capabilities", [])) <= 20, "capabilities: max 20")
    for c in i.get("capabilities", []):
        text(c, "capability", 120)
    prompts = i.get("defaultPrompt", [])
    check(len(prompts) <= 3, "defaultPrompt: max 3")
    check(len({" ".join(unicodedata.normalize("NFKC", p).split()) for p in prompts}) == len(prompts), "defaultPrompt: must be unique")
    for p in prompts:
        text(p, "defaultPrompt", 128)
        check("@" not in p, "defaultPrompt: no @mentions")
    for key in ("websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"):
        https(i.get(key), key, 1024)
    for key, background in (("brandColor", "#FFFFFF"), ("brandColorDark", "#212121")):
        v = i.get(key, "")
        if check(re.fullmatch(r"#[0-9A-Fa-f]{6}", v), f"{key}: must be #RRGGBB"):
            check(contrast(v, background) >= 2, f"{key}: contrast {contrast(v, background):.1f}:1 on {background}, needs 2:1")
    icon(i.get("logo"), "logo")
    icon(i.get("composerIcon"), "composerIcon")
    for key in ("logoDark", "composerIconDark"):
        if key in i:
            icon(i[key], key)

    r = ext["review"]
    positive, negative = r["test_cases"]["positive"], r["test_cases"]["negative"]
    check(len(positive) == 5 and len(negative) == 3, f"test cases: {len(positive)} positive and {len(negative)} negative, needs 5 and 3")
    for n, case in enumerate(positive, 1):
        for key in ("description", "prompt", "tools_triggered", "expected_behavior"):
            text(case.get(key), f"positive case {n}, {key}", 4000)
    for n, case in enumerate(negative, 1):
        for key in ("description", "prompt"):
            text(case.get(key), f"negative case {n}, {key}", 4000)
    if str(r.get("demo_recording_url", "")).startswith("["):
        pending.append(f"demo_recording_url: placeholder {r['demo_recording_url']}")
    else:
        https(r.get("demo_recording_url"), "demo_recording_url", 1024)
    check(r.get("commerce") is False, "commerce: expected false")
    text(r.get("commerce_description"), "commerce_description", 4000)
    check(not {"test_credentials", "reviewer_instructions"} & set(r), "review: credentials do not go in the package")

    p = ext["publication"]
    check(all(re.fullmatch(r"[A-Z]{2}", c) for c in p.get("countries", [])), "countries: uppercase two-letter codes")
    text(p.get("release_notes"), "release_notes", 4000, one_line=False)
    for locale, t in (p.get("translations") or {}).items():
        text(t.get("subtitle"), f"{locale} subtitle", 30)
        text(t.get("description"), f"{locale} description", 4000, one_line=False)
    return m


def server():
    d = json.loads((ROOT / "mcp.json").read_text(encoding="utf-8"))
    check(d.get("$schema") == SCHEMA + "mcp.schema.json", "mcp.json: wrong $schema")
    servers = list(d.get("mcpServers", {}).values())
    if not check(len(servers) == 1, "mcp.json: needs exactly one server"):
        return ""
    s = servers[0]
    check(s.get("type") == "streamable-http", "mcp.json: type must be streamable-http")
    https(s.get("url"), "mcp.json url", 1024)
    check(s.get("extensions", {}).get("com.openai", {}).get("auth") == {"type": "none"}, "mcp.json: auth.type must be none")
    check(not s.get("headers"), "mcp.json: no headers")
    warnings.append("mcp.json: 'extensions' in a server entry is required by the OpenAI documentation but not accepted by the public Agent Plugins 1.0.0 schema")
    return s["url"]


def files():
    found = sorted(p for p in ROOT.rglob("*") if p.is_file())
    for p in found:
        rel = p.relative_to(ROOT).as_posix()
        check(not p.is_symlink() and not any(x.startswith(".") for x in rel.split("/")), f"{rel}: links and hidden files are not allowed")
        check(not rel.startswith("hooks/"), f"{rel}: hooks are not allowed")
        if p.suffix in (".md", ".json"):
            check(not SECRETS.search(p.read_text(encoding="utf-8")), f"{rel}: looks like it holds a secret")
    skills = [p for p in found if p.name == "SKILL.md"]
    check([p.relative_to(ROOT).as_posix() for p in skills] == ["skills/ghost-writer/SKILL.md"], "skills: expected only skills/ghost-writer/SKILL.md")
    for p in skills:
        body = p.read_text(encoding="utf-8")
        fm = re.match(r"---\nname: ([\w-]+)\ndescription: (\".*\")\n---\n", body)
        if check(fm, "SKILL.md: front matter needs name and a quoted description"):
            check(fm[1] == p.parent.name, "SKILL.md: name must match its folder")
            text(json.loads(fm[2]), "SKILL.md description", 1024)
        check(not re.search(r"checkout|kdp-ready-pack|imitationpress|buy\.stripe", body, re.I), "SKILL.md: mentions a paid service or a checkout")
    return [p for p in found if p.name != "README.md"]


def build(out, members):
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for p in members:  # fixed date: the same files always give the same hash
            info = zipfile.ZipInfo(p.relative_to(ROOT).as_posix(), (2026, 1, 1, 0, 0, 0))
            info.compress_type, info.external_attr = zipfile.ZIP_DEFLATED, 0o644 << 16
            z.writestr(info, p.read_bytes())
    with zipfile.ZipFile(out) as z:
        names = z.namelist()
        check(z.testzip() is None and "plugin.json" in names and "mcp.json" in names, "ZIP: plugin.json and mcp.json must be at the root")
        check(all(not n.startswith("/") and "\\" not in n and ".." not in n.split("/") for n in names), "ZIP: unsafe path")
        for i in z.infolist():
            print(f"  {i.file_size:>7}  {i.filename}")
    data = Path(out).read_bytes()
    check(len(data) <= 100 * 10**6, "ZIP: over 100 MB")
    print(f"ZIP {out}\n  {len(data)} bytes, sha256 {hashlib.sha256(data).hexdigest()}")


def fetch(url, payload=None):
    headers = {"User-Agent": "curl/8 openai-package-check", "Accept": "application/json, text/event-stream"}
    data = json.dumps(payload).encode() if payload else None
    if data:
        headers["Content-Type"] = "application/json"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data, headers), timeout=20) as r:
            return r.status, r.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        return e.code, ""


def live(m, url):
    i = m["extensions"]["com.openai"]["interface"]
    for key in ("websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"):
        status, _ = fetch(i[key])
        print(f"  {status}  {i[key]}")
        if key == "termsOfServiceURL" and status == 404:
            pending.append("terms page: still a draft (content/terms.md), 404 online")
        else:
            check(status == 200, f"{key}: HTTP {status}")

    def rpc(method, params=None):
        status, body = fetch(url, {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}})
        check(status == 200, f"MCP {method}: HTTP {status}")
        return json.loads(body[body.index("{"):])["result"]

    info = rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "openai-package-check", "version": "1"}})
    print(f"  MCP {info['serverInfo']['name']} {info['serverInfo']['version']}, protocol {info['protocolVersion']}")
    tools = {t["name"]: t.get("annotations", {}) for t in rpc("tools/list")["tools"]}
    for name, a in tools.items():
        print(f"  {name}: {json.dumps(a)}")
        check(all(isinstance(a.get(h), bool) for h in HINTS), f"tool {name}: missing annotations")
    for case in m["extensions"]["com.openai"]["review"]["test_cases"]["positive"]:
        check(set(case["tools_triggered"].split(", ")) <= set(tools), f"test case uses an unknown tool: {case['tools_triggered']}")
    # commerce=false must be true for everything the server can say. The reading paths are not called: that tool records.
    names = [p["name"] for p in rpc("prompts/list")["prompts"]]
    said = {"initialize": info, "tools/list": rpc("tools/list"), "resources/list": rpc("resources/list"), "skills/list": rpc("skills/list")}
    with ThreadPoolExecutor(6) as pool:
        said.update(zip(names, pool.map(lambda n: rpc("tools/call", {"name": "read_instruction", "arguments": {"name": n}}), names)))
    for where, answer in said.items():
        found = PAID.search(json.dumps(answer))
        check(not found, f"commerce=false is not true: {where} mentions '{found and found[0]}'")
        check(not answer.get("isError"), f"MCP {where}: error")
    print(f"  {len(names)} guides read, none may mention a paid service")
    status, _ = fetch(ORIGIN.match(url)[0] + "/.well-known/openai-apps-challenge")
    if status == 404:
        pending.append("domain challenge: 404, waiting for the token of the OpenAI portal")
    else:
        check(status == 200, f"domain challenge: HTTP {status}")


def main():
    a = argparse.ArgumentParser(description="Check the OpenAI plugin package.")
    a.add_argument("--live", action="store_true")
    a.add_argument("--zip", metavar="OUT")
    a = a.parse_args()
    m, url, members = manifest(), server(), files()
    if a.zip:
        build(a.zip, members)
    if a.live:
        live(m, url)
    for title, items in (("ERROR", errors), ("PENDING", list(dict.fromkeys(pending))), ("WARNING", warnings)):
        print(f"\n{title}: {len(items)}")
        for x in items:
            print(f"  - {x}")
    sys.exit(1 if errors else 2 if pending else 0)


if __name__ == "__main__":
    main()
