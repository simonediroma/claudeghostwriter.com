#!/usr/bin/env python3
"""
Build the search index for agents (GET /.well-known/search?q=…, served by the edge Worker, edge/search.js).

Runs AFTER `hugo`: reads the Markdown outputs Hugo produced (public/**/index.md: pages, guides, books) and the agent
instructions (public/.well-known/agent-skills/*/SKILL.md), writes public/search-index.json.

Usage: python scripts/build_search_index.py [public]
"""
from __future__ import annotations

import json
import re
import sys
from datetime import date
from pathlib import Path

BASE = "https://claudeghostwriter.com"


def split(text: str) -> tuple[dict, str]:
    m = re.match(r"^---\n(.*?)\n---\n?", text, flags=re.S)
    fm = {}
    for line in (m.group(1).splitlines() if m else []):
        if ":" in line and not line.startswith(" "):
            k, v = line.split(":", 1)
            v = v.strip()
            try:
                fm[k.strip()] = json.loads(v) if v.startswith('"') else v
            except json.JSONDecodeError:
                fm[k.strip()] = v.strip('"')
    return fm, (text[m.end():] if m else text).strip()


def kind(rel: str) -> str:
    if rel.startswith("books/") and rel != "books/index.md":
        return "book"
    if rel.startswith("guides/") and rel != "guides/index.md":
        return "guide"
    return "page"


def main() -> None:
    public = Path(sys.argv[1] if len(sys.argv) > 1 else "public")
    docs = []
    skills = json.loads((public / ".well-known" / "agent-skills" / "index.json").read_text(encoding="utf-8"))["skills"]
    for s in skills:
        fm, body = split((public / s["url"].lstrip("/")).read_text(encoding="utf-8"))
        docs.append({"title": f"Instruction: {s['name']}", "url": BASE + s["url"], "kind": "instruction for agents",
                     "description": s["description"], "text": body})
    for f in sorted(public.rglob("index.md")):
        rel = f.relative_to(public).as_posix()
        if rel.startswith(".well-known/"):
            continue
        fm, body = split(f.read_text(encoding="utf-8"))
        url = fm.get("url") or f"{BASE}/{rel[:-len('index.md')]}"
        docs.append({"title": fm.get("title") or url, "url": url, "kind": kind(rel),
                     "description": fm.get("description", ""), "text": body})
    (public / "search-index.json").write_text(json.dumps({"generated": date.today().isoformat(), "docs": docs},
                                                         ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"✓ search index: {len(docs)} documents ({len(skills)} instructions)")


if __name__ == "__main__":
    main()
