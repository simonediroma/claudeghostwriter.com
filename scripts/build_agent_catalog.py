#!/usr/bin/env python3
"""
Build the agent instructions catalog (Agent Skills Discovery v0.2.0) into static/.well-known/agent-skills/
(git-ignored, rebuilt by CI before `hugo`), plus mcp-skills.json: the entries the MCP server returns for
skills/list and skills/get (Skills over MCP extension, SEP-2640).
The same SKILL.md files also go to static/.well-known/skills/ (git-ignored too), with an index in the format read by
Hermes Agent, which only looks under /.well-known/skills/.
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
ARD = ROOT / "static" / ".well-known" / "ai-catalog.json"
SCHEMA = "https://schemas.agentskills.io/discovery/0.2.0/schema.json"
PERSONAS = {"target-reader": "reader-target", "hostile-reader": "reader-hostile", "domain-expert": "reader-domain-expert",
            "editor": "reader-editor", "out-of-target": "reader-out-of-target"}
GENRES = ["essay", "fiction", "manual", "biography", "fable", "childrens-book"]
# Headings of the presets that refer to plugin skills → names of the instructions on this site.
RENAME = {"consistency-check adaptations": "continuity adaptations"}
# Wording that skill scanners mistake for prompt injection: Hermes Agent refuses to install a skill with "pretend to be".
REWORD = {"Children do not pretend to be interested.": "Children do not fake interest."}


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
    for out in (OUT, HERMES):
        if out.exists():
            shutil.rmtree(out)
        out.mkdir(parents=True)
    skills = []
    mcp = []  # Skills over MCP (io.modelcontextprotocol/skills): entries for skills/list and skills/get

    def add(name: str, text: str) -> None:
        data = text.encode("utf-8")
        for out in (OUT, HERMES):
            (out / name).mkdir(parents=True, exist_ok=True)
            (out / name / "SKILL.md").write_bytes(data)
        skills.append({"name": name, "type": "skill-md", "description": frontmatter(text)["description"],
                       "url": f"/.well-known/agent-skills/{name}/SKILL.md",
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

    skills.sort(key=lambda s: ({"welcome": 0, "ghost-writer": 1}.get(s["name"], 2), s["name"]))
    (OUT / "index.json").write_text(json.dumps({"$schema": SCHEMA, "skills": skills}, indent=2, ensure_ascii=False)
                                    + "\n", encoding="utf-8")
    hermes = [{"name": s["name"], "description": s["description"], "files": ["SKILL.md"]} for s in skills]
    (HERMES / "index.json").write_text(json.dumps({"skills": hermes}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    order = [s["name"] for s in skills]
    mcp.sort(key=lambda e: order.index(e["frontmatter"]["name"]))
    (OUT / "mcp-skills.json").write_text(json.dumps({"skills": mcp}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    ard = ARD.read_bytes()
    for entry in json.loads(ard)["entries"]:
        m = re.search(r"/agent-skills/([^/]+)/SKILL\.md$", entry["url"])
        if m and m.group(1) not in order:
            raise SystemExit(f"ai-catalog.json: {entry['identifier']} points to a missing instruction ({m.group(1)})")
    ARD.with_name("ard.json").write_bytes(ard)
    print(f"✓ agent instructions: {len(skills)} (plugin {version} for genres and personas)")


if __name__ == "__main__":
    main()
