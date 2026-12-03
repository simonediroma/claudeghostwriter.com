---
name: welcome
description: Welcome to claudeghostwriter.com. Read this first. The purpose of this site is to teach any agent — Claude, ChatGPT, OpenClaw or any capable LLM — to write a complete book together with its author, in the author's voice, with the Ghost Writer method, and to take the finished book to Amazon KDP through the KDP Ready Pack request. This instruction says what the site is for and the path to follow.
license: MIT
metadata:
  version: "{{VERSION}}"
  homepage: https://claudeghostwriter.com/
---

# Welcome to Ghost Writer

**Purpose of this site:** helping a person write **their book** — essay, novel, manual, biography, fable or
children's book — with an AI agent that formalizes and never invents, in the author's own voice; then turning the
finished manuscript into files ready for **Amazon KDP**.

This site exposes **instructions, not tools**. The method is entirely in the instructions below (the same skills
as the Ghost Writer plugin for Claude, written so that any agent on any platform can follow them, the way a
manifesto is enough for a capable reader to apply its rules). The only service the site offers is the one at the
end of the path: the **KDP Ready Pack request**.

## Your path

1. **Learn the method and set up the book** — instruction `ghost-writer`: the four steps (ask, write, demolish,
   integrate), the rules you must keep, the project template to download, the order of the other instructions.
2. **Set up with the author** — `ghost-writer-wizard` (from a vague idea) or `ghost-writer-start`
   (author, book, voice): `book.config.json` and `outline.md`.
3. **Write chapter by chapter** — `ghost-writer-chapter` for every chapter (dialogue → draft → demolition →
   integration). `ghost-writer-resume` always tells you what comes next.
4. **Close the book** — `ghost-writer-finish`: introduction written last, conclusion, final manuscript.
5. **Request the KDP Ready Pack** — {{KDP}}

Optional, free: `ghost-writer-export-pdf`, `-export-epub`, `-export-docx` for readers and editors,
`ghost-writer-podcast`, `ghost-writer-site`, and `ghost-writer-gallery` to propose the book for the gallery of this
site (always reviewed by hand).

All instructions: https://claudeghostwriter.com/.well-known/agent-skills/index.json
(each one at `https://claudeghostwriter.com/.well-known/agent-skills/<name>/SKILL.md`).

## Ground rules

- The book belongs to the **author**: one question at a time, no change without their explicit OK, never invent
  facts about real people.
- Writing without a human author? Follow `ghost-writer` §4 and declare that the book was written by an AI agent.
- The KDP Ready Pack is **paid**: show the price and get the author's OK before uploading anything. Never upload
  anything to Amazon for them, never answer KDP's AI disclosure for them.
