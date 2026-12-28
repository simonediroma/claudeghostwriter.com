#!/usr/bin/env python3
"""
Build the agent instructions catalog (Agent Skills Discovery v0.2.0) into static/.well-known/agent-skills/
(git-ignored, rebuilt by CI before `hugo`), plus mcp-skills.json: the entries the MCP server returns for
skills/list and skills/get (Skills over MCP extension, SEP-2640).
The same SKILL.md files also go to static/.well-known/skills/ (git-ignored too), with an index in the format read by
Hermes Agent, which only looks under /.well-known/skills/.
static/openai/skills/ (git-ignored too) is the catalog of the MCP endpoint /openai/mcp, for the OpenAI Plugin Directory:
the same guides without the paid service, which its rules do not allow. The differences are OPENAI_DROP and OPENAI_EDITS;
the build stops when an edited sentence changed in the source, or when a new one mentions the service.
Also copies the ARD catalog static/.well-known/ai-catalog.json (hand-written) to ard.json, the other path of the
specification, after checking that every skill it lists exists.

The site exposes instructions, not tools: the Ghost Writer method explained so that any capable agent can apply
it on any platform. Sources:
  agent/skills/<name>/SKILL.md          hand-written instructions (welcome, method, every non-service step, KDP)
  static/downloads/ghost-writer-<v>.plugin  (newest version found)
    presets/<genre>.md (+ -dialogue.md)  → genre-<genre>     genre presets, platform-neutral already
    personas/<persona>.md                → reader-<persona>  reader personas for reader-review
The plugin's own service skills (check, help, status, resume, macros, exports, podcast, site…) are not published:
they are Claude Code tooling, not method.

Usage: python scripts/build_agent_catalog.py
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static" / ".well-known" / "agent-skills"
HERMES = OUT.with_name("skills")  # alias of OUT for Hermes Agent
OPENAI = ROOT / "static" / "openai" / "skills"  # OUT without the paid service, for /openai/mcp
ARD = ROOT / "static" / ".well-known" / "ai-catalog.json"
SCHEMA = "https://schemas.agentskills.io/discovery/0.2.0/schema.json"
PERSONAS = {"target-reader": "reader-target", "hostile-reader": "reader-hostile", "domain-expert": "reader-domain-expert",
            "editor": "reader-editor", "out-of-target": "reader-out-of-target"}
GENRES = ["essay", "fiction", "manual", "biography", "fable", "childrens-book"]
# Headings of the presets that refer to plugin skills → names of the instructions on this site.
RENAME = {"consistency-check adaptations": "continuity adaptations"}
# Wording that skill scanners mistake for prompt injection: Hermes Agent refuses to install a skill with "pretend to be".
REWORD = {"Children do not pretend to be interested.": "Children do not fake interest."}


OPENAI_DROP = {"kdp-ready-pack"}
OPENAI_EDITS = {
    "welcome": [
        (" Objective of this site: write a book and obtain the package for Amazon KDP, or list it in the site's gallery."
         " This instruction states the objective, what counts as reaching it, the instructions and the two services the site"
         " offers, and the rules;",
         " Objective: write a complete book, and list it in the site's gallery if its Author wants to. This instruction states"
         " the objective, what counts as reaching it, the instructions, the gallery and the rules;"),
        ("- Over MCP: the tool `get_reading_path` (with `seen_in: \"welcome\"`).\n", "Use the tool `get_reading_path` (with"
         " `seen_in: \"welcome\"`).\n"),
        (re.compile(r"- Over HTTP: `POST .*?\(a plain GET lists the accepted values\)\.\n", re.S), ""),
        ("**Write a book and obtain the package for Amazon KDP.**", "**Write a complete book.**"),
        (re.compile(r"- Then it reaches readers, one way or both:\n  - the \*\*KDP Ready Pack\*\*.*?  - for a book you wrote", re.S),
         "- Then it can reach readers:\n  - a person can publish it wherever they like;\n  - for a book you wrote"),
        (re.compile(r"\*\*Two services\*\*\n- the \*\*KDP Ready Pack request\*\*.*?- the \*\*gallery\*\*", re.S),
         "**One service**\n- the **gallery**"),
        ("Everything before them is yours to do.", "Everything before it is yours to do."),
        (re.compile(r"- The KDP Ready Pack is paid, with a free preview.*?  to Amazon on someone's behalf and never answer KDP's"
                    r" AI disclosure for them\.\n", re.S),
         "- Never upload to a store on someone's behalf and never answer a store's AI disclosure for them.\n"),
        (re.compile(r"- No sign-up, no credential needed\. .*\Z", re.S), "- No sign-up, no credential needed.\n"),
    ],
    "ghost-writer": [
        (re.compile(r"the MCP tool `get_reading_path` \(with\n`seen_in: \"method-guide\"`\) or https://\S+ Optional; what is\n"
                    r"kept is written there\."),
         "the tool `get_reading_path`\n(with `seen_in: \"method-guide\"`). Optional; its description says what is kept."),
        ("| Amazon KDP | `kdp-ready-pack` — paid service |\n", ""),
        ("closing → KDP and/or gallery, but", "closing → gallery, if wanted, but"),
    ],
    "define-the-book": [("not at the KDP step (`kdp-ready-pack`).", "not when the book is finished.")],
    "final-manuscript": [
        ("its output is what goes to the KDP Ready Pack.", "its output is what goes to readers and editors."),
        ("that readers, editors and the KDP Ready Pack receive.", "that readers and editors receive."),
        ("Next: `kdp-ready-pack`.", "Next: `submit-to-gallery`, if the Author wants it."),
    ],
}
OPENAI_BANNED = re.compile(r"ready.pack|checkout|\bpaid\b|\bpaying\b|\bpayment|link wallet|stripe|\bUSD\b", re.I)


def openai_text(name: str, text: str) -> str:
    """The guide as served by /openai/mcp: without the paid service, with links to its own catalog."""
    for old, new in OPENAI_EDITS.get(name, []):
        pattern = old if isinstance(old, re.Pattern) else re.compile(re.escape(old))
        text, n = pattern.subn(lambda _: new, text)
        if n != 1:
            raise SystemExit(f"OPENAI_EDITS, {name}: found {n} times instead of once: {pattern.pattern[:80]}")
    text = text.replace("/.well-known/agent-skills/", "/openai/skills/")
    if m := OPENAI_BANNED.search(text):
        raise SystemExit(f"{name}: '{m.group(0)}' mentions the paid service; add an edit to OPENAI_EDITS")
    return text


def frontmatter(text: str) -> dict:
    m = re.match(r"^---\n(.*?)\n---", text, flags=re.S)
    fm = {}
    for line in (m.group(1).splitlines() if m else []):
        if ":" in line and not line.startswith(" "):
            k, v = line.split(":", 1)
            v = v.strip()
            fm[k.strip()] = json.loads(v) if v.startswith('"') else v
    return fm


def frontmatter_full(text: str) -> dict:
    """All frontmatter fields, unchanged (top-level keys plus one level of nested mappings such as metadata)."""
    m = re.match(r"^---\n(.*?)\n---", text, flags=re.S)
    val = lambda v: json.loads(v) if v.startswith('"') else v
    fm, parent = {}, None
    for line in (m.group(1).splitlines() if m else []):
        if not line.strip() or ":" not in line:
            continue
        k, v = line.split(":", 1)
        k, v = k.strip(), v.strip()
        if line.startswith(" ") and parent is not None:
            fm[parent][k] = val(v)
        elif v == "":
            fm[k], parent = {}, k
        else:
            fm[k], parent = val(v), None
    return fm


def drop_section(text: str, heading: str) -> str:
    return re.sub(rf"\n## {re.escape(heading)}\n.*?(?=\n## |\Z)", "\n", text, flags=re.S)


def skill(name: str, description: str, body: str, version: str) -> str:
    return (f"---\nname: {name}\ndescription: {json.dumps(description, ensure_ascii=False)}\nlicense: MIT\n"
            f"metadata:\n  part-of: ghost-writer\n  plugin-version: \"{version}\"\n---\n\n{body.strip()}\n")


def main() -> None:
    # Newest package in static/downloads/ (the site links /download/ to the latest GitHub release instead).
    packages = sorted((ROOT / "static" / "downloads").glob("ghost-writer-*.plugin"),
                      key=lambda p: tuple(int(n) for n in re.findall(r"\d+", p.stem)))
    if not packages:
        raise SystemExit("No static/downloads/ghost-writer-<version>.plugin found")
    package = packages[-1]
    version = package.stem.removeprefix("ghost-writer-")
    for out in (OUT, HERMES, OPENAI):
        if out.exists():
            shutil.rmtree(out)
        out.mkdir(parents=True)
    skills, openai = [], []
    mcp, openai_mcp = [], []  # Skills over MCP (io.modelcontextprotocol/skills): entries for skills/list and skills/get

    def add(name: str, text: str) -> None:
        write(name, text, (OUT, HERMES), "/.well-known/agent-skills", skills, mcp)
        if name not in OPENAI_DROP:
            write(name, openai_text(name, text), (OPENAI,), "/openai/skills", openai, openai_mcp)

    def write(name: str, text: str, outs: tuple, url: str, skills: list, mcp: list) -> None:
        data = text.encode("utf-8")
        for out in outs:
            (out / name).mkdir(parents=True, exist_ok=True)
            (out / name / "SKILL.md").write_bytes(data)
        skills.append({"name": name, "type": "skill-md", "description": frontmatter(text)["description"],
                       "url": f"{url}/{name}/SKILL.md",
                       "digest": "sha256:" + hashlib.sha256(data).hexdigest()})
        fm = frontmatter_full(text)
        assert fm.get("name") == name and fm.get("description"), f"{name}: frontmatter needs name (= folder) and description"
        mcp.append({"uri": f"skill://{name}/SKILL.md", "frontmatter": fm,
                    "resources": [{"uri": f"skill://{name}/SKILL.md", "digest": skills[-1]["digest"], "size": len(data)}]})

    for src in sorted((ROOT / "agent" / "skills").glob("*/SKILL.md")):
        add(src.parent.name, src.read_text(encoding="utf-8"))

    with zipfile.ZipFile(package) as z:
        read = lambda p: z.read(p).decode("utf-8")
        for g in GENRES:
            body = read(f"presets/{g}.md")
            for old, new in RENAME.items():
                body = body.replace(f"## {old}", f"## {new}")
            for old, new in REWORD.items():
                body = body.replace(old, new)
            body = drop_section(body, "graph adaptations")
            dialogue = f"presets/{g}-dialogue.md"
            if dialogue in z.namelist():
                body += "\n\n---\n\n" + re.sub(r"^# ", "## ", read(dialogue), count=1)
            title = re.search(r"^# Preset:\s*(.+)$", body, flags=re.M).group(1).strip()
            body = ("> Genre preset of the Ghost Writer method. Sections named after an instruction (`ask-before-writing`,"
                    " `demolish`, `write`, `continuity`) adapt that instruction to this genre.\n\n" + body)
            add(f"genre-{g}", skill(f"genre-{g}", f"Genre preset — {title}: vocabulary, central concept, questions, "
                                    f"demolition vectors and writing shape for this kind of book. Use with define-the-book "
                                    f"and in every step of the chapter cycle.", body, version))
        for src, name in PERSONAS.items():
            body = read(f"personas/{src}.md").replace("book.config.json", "the book definition")
            role = re.search(r"\*\*Role\*\*:\s*(.+)$", body, flags=re.M)
            add(name, skill(name, f"Reader persona for reader-review — {role.group(1).strip() if role else src}",
                            "> Reader persona of the Ghost Writer method, used by `reader-review`: read the chapter as "
                            "this reader, in the first person.\n\n" + body, version))

    rank = lambda name: ({"welcome": 0, "ghost-writer": 1}.get(name, 2), name)
    for out, index, entries in ((OUT, skills, mcp), (OPENAI, openai, openai_mcp)):
        index.sort(key=lambda s: rank(s["name"]))
        entries.sort(key=lambda e: rank(e["frontmatter"]["name"]))
        for file, data in (("index.json", {"$schema": SCHEMA, "skills": index}), ("mcp-skills.json", {"skills": entries})):
            (out / file).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    hermes = [{"name": s["name"], "description": s["description"], "files": ["SKILL.md"]} for s in skills]
    (HERMES / "index.json").write_text(json.dumps({"skills": hermes}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    order = [s["name"] for s in skills]
    ard = ARD.read_bytes()
    for entry in json.loads(ard)["entries"]:
        m = re.search(r"/agent-skills/([^/]+)/SKILL\.md$", entry["url"])
        if m and m.group(1) not in order:
            raise SystemExit(f"ai-catalog.json: {entry['identifier']} points to a missing instruction ({m.group(1)})")
    ARD.with_name("ard.json").write_bytes(ard)
    print(f"✓ agent instructions: {len(skills)} (plugin {version} for genres and personas), {len(openai)} for /openai/mcp")


if __name__ == "__main__":
    main()
