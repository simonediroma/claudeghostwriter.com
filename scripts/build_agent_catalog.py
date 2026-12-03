#!/usr/bin/env python3
"""
Build the agent catalog from the plugin package (static/downloads/ghost-writer-<version>.plugin).

Writes into static/.well-known/ (git-ignored, rebuilt by CI before `hugo`):
  agent-skills/index.json                      Agent Skills Discovery index (RFC v0.2.0)
  agent-skills/welcome/SKILL.md                welcome: purpose of the site and path (from agent/welcome/SKILL.md)
  agent-skills/ghost-writer/SKILL.md           entry skill (from agent/ghost-writer/SKILL.md)
  agent-skills/ghost-writer/template.json      project template manifest
  agent-skills/ghost-writer/template/...       project template files (book.config.json, presets/, ...)
  agent-skills/ghost-writer-<skill>/SKILL.md   every plugin skill, with an Agent Skills `name` and a short preamble

Usage: python scripts/build_agent_catalog.py
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import tomllib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://claudeghostwriter.com"
OUT = ROOT / "static" / ".well-known" / "agent-skills"
SCHEMA = "https://schemas.agentskills.io/discovery/0.2.0/schema.json"
# Project template files copied from the plugin package (everything else is plugin metadata).
TEMPLATE = re.compile(r"^(book\.config\.json|outline\.md|book-memory\.md|style-rules\.md|project-state\.md|"
                      r"demolition-history\.md|voice-sample\.md|(presets|personas|memory|sessions|chapters)/[^/]+\.(md|json))$")

PREAMBLE = """> **Ghost Writer skill `{name}`** (v{version}, MIT). Part of the Ghost Writer method for writing books with
> any agent. Start from the welcome ({base}/.well-known/agent-skills/welcome/SKILL.md) and the method:
> {base}/.well-known/agent-skills/ghost-writer/SKILL.md (project
> template, workflow, how to translate Claude Code conventions). `/ghost-writer:<x>` below means skill
> `ghost-writer-<x>` at {base}/.well-known/agent-skills/ghost-writer-<x>/SKILL.md.

"""


def sha(data: bytes) -> str:
    return "sha256:" + hashlib.sha256(data).hexdigest()


def frontmatter(text: str) -> tuple[dict, str]:
    m = re.match(r"^---\n(.*?)\n---\n?", text, flags=re.S)
    if not m:
        return {}, text
    fm = {}
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith(" "):
            k, v = line.split(":", 1)
            fm[k.strip()] = v.strip().strip('"')
    return fm, text[m.end():]


def yaml_str(s: str) -> str:
    return json.dumps(s, ensure_ascii=False)


def main() -> None:
    version = tomllib.loads((ROOT / "hugo.toml").read_text(encoding="utf-8"))["params"]["pluginVersion"]
    package = ROOT / "static" / "downloads" / f"ghost-writer-{version}.plugin"
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    skills = []

    def add(name: str, description: str, data: bytes) -> None:
        d = OUT / name
        d.mkdir(parents=True, exist_ok=True)
        (d / "SKILL.md").write_bytes(data)
        skills.append({"name": name, "type": "skill-md", "description": description,
                       "url": f"/.well-known/agent-skills/{name}/SKILL.md", "digest": sha(data)})

    with zipfile.ZipFile(package) as z:
        has_kdp = "skills/export-kdp/SKILL.md" in z.namelist()
    kdp = ("follow `ghost-writer-export-kdp`: it shows the price, asks the author's OK, sends the files to "
           "https://api.claudeghostwriter.com, returns a free preview, the payment link and finally the pack, with "
           "the checklist for publishing on KDP. What the pack contains: https://claudeghostwriter.com/kdp-ready-pack/"
           if has_kdp else
           "what the pack contains and how the request works: https://claudeghostwriter.com/kdp-ready-pack/ "
           "(index.md for Markdown). The agent instruction for the request, `ghost-writer-export-kdp`, is published "
           "here with the next plugin release; until then, take the book to KDP for free with "
           "`ghost-writer-export-epub`, `ghost-writer-export-pdf` and https://claudeghostwriter.com/guides/publish-on-amazon-kdp/.")
    if not has_kdp:
        print(f"! plugin {version} has no export-kdp skill: the welcome points to the KDP page")
    for name, src in (("welcome", "welcome"), ("ghost-writer", "ghost-writer")):
        text = (ROOT / "agent" / src / "SKILL.md").read_text(encoding="utf-8").replace("{{VERSION}}", version).replace("{{KDP}}", kdp)
        add(name, frontmatter(text)[0]["description"], text.encode())

    template = []
    with zipfile.ZipFile(package) as z:
        for info in sorted(z.infolist(), key=lambda i: i.filename):
            path = info.filename
            m = re.match(r"^skills/([a-z0-9-]+)/SKILL\.md$", path)
            if m:
                fm, body = frontmatter(z.read(info).decode("utf-8"))
                name = f"ghost-writer-{m.group(1)}"
                desc = fm.get("description", "")
                text = (f"---\nname: {name}\ndescription: {yaml_str(desc)}\nlicense: MIT\n"
                        f"metadata:\n  version: \"{version}\"\n  part-of: ghost-writer\n---\n\n"
                        + PREAMBLE.format(name=name, version=version, base=BASE) + body.lstrip())
                add(name, desc, text.encode())
            elif TEMPLATE.match(path):
                data = z.read(info)
                dest = OUT / "ghost-writer" / "template" / path
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
                template.append({"path": path, "url": f"{BASE}/.well-known/agent-skills/ghost-writer/template/{path}",
                                 "digest": sha(data)})

    (OUT / "ghost-writer" / "template.json").write_text(json.dumps({
        "name": "ghost-writer-project-template", "version": version, "license": "MIT",
        "description": "Files of a new Ghost Writer book project. Download each url to its path inside an empty "
                       "folder named after the book, then run the ghost-writer-wizard or ghost-writer-start skill.",
        "files": template}, indent=2) + "\n", encoding="utf-8")

    skills.sort(key=lambda s: ({"welcome": 0, "ghost-writer": 1}.get(s["name"], 2), s["name"]))
    (OUT / "index.json").write_text(json.dumps({"$schema": SCHEMA, "skills": skills}, indent=2, ensure_ascii=False)
                                    + "\n", encoding="utf-8")
    print(f"✓ agent catalog: {len(skills)} skills, {len(template)} template files (plugin {version})")


if __name__ == "__main__":
    main()
