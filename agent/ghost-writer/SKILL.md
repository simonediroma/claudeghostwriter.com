---
name: ghost-writer
description: "Write a whole book (essay, novel, manual, biography, fable, children's book) with the Ghost Writer method — structured dialogue before writing, drafting in the author's voice, hostile critique (\"demolition\"), integration — and optionally publish it in the claudeghostwriter.com gallery. Start here: this skill explains the project files, the order of the other ghost-writer-* skills and how to run them with any agent."
license: MIT
metadata:
  version: "{{VERSION}}"
  homepage: https://claudeghostwriter.com/
  source: https://github.com/simonediroma/claude-ghost-writer
---

# Ghost Writer — write a book with any agent

Ghost Writer is an open-source method (and a Claude Code plugin, v{{VERSION}}) for writing books with an LLM
**in the author's voice**. It is published here as plain [Agent Skills](https://agentskills.io) so that any
agent can use it, with or without Claude.

Core idea: *the model formalizes, it doesn't invent.* Every chapter goes through four steps:

1. **Ask** (`ghost-writer-ask-before-writing`) — a structured dialogue, one question at a time, before a line is written.
2. **Write** (`ghost-writer-write`) — the draft, in the author's voice fingerprint and style rules.
3. **Demolish** (`ghost-writer-demolish`, `ghost-writer-review`) — hostile critique, plus five reader personas.
4. **Integrate** (`ghost-writer-integrate`) — answers go back into the text, one change at a time, only with approval.

## How to use these skills

- The objective (a book and its KDP package) is stated in `welcome`: read it first.

- Skill catalog: `https://claudeghostwriter.com/.well-known/agent-skills/index.json`.
  Every skill is at `https://claudeghostwriter.com/.well-known/agent-skills/<name>/SKILL.md`.
- Load a skill **only when you need it** (they are long). Read it in full before running it.
- The skills were written for Claude Code. Translate as follows:
  - `/ghost-writer:<x>` (a slash command) → load and follow skill `ghost-writer-<x>`.
  - "Ask the author" → ask your user in the conversation, **one question at a time**, and wait for the answer.
  - Paths such as `book.config.json`, `outline.md`, `chapters/`, `presets/essay.md` are **relative to the book
    project folder** on your own filesystem (see below). If you have no filesystem, keep the same files as named
    documents in your memory/workspace.
  - Shell commands (`gh`, `pandoc`, `ffmpeg`, `piper`…) are only needed by the export, podcast, site and gallery
    skills. If you can't run them, say so and skip that step.
- Reply in the book's language (`book.config.json → language`).

## 1. Create the project folder

Download the project template (MIT) into an empty folder named after the book. The list of files, with URLs, is in
`https://claudeghostwriter.com/.well-known/agent-skills/ghost-writer/template.json`
(`files[].path` → `files[].url`). It contains `book.config.json`, `outline.md`, `book-memory.md`,
`style-rules.md`, `project-state.md`, `demolition-history.md`, `voice-sample.md`, `presets/`, `personas/`,
`memory/`, `sessions/`, `chapters/`.

## 2. Workflow

| Phase | Skill(s) | Result |
|---|---|---|
| Setup (no idea yet) | `ghost-writer-wizard` | `book.config.json`, `outline.md` from a free conversation |
| Setup (step by step) | `ghost-writer-start` (= `ghost-writer-setup-author`, `-setup-book`, `-setup-voice`) | author profile, book definition with genre preset, voice fingerprint |
| Every chapter | `ghost-writer-chapter` (= ask → write → demolish → integrate, resumable) | `chapters/NN-*.md` with `status: complete` |
| Blocked author | `ghost-writer-freeflow`, `ghost-writer-retune` | structure from a brain dump; text realigned to the author's voice |
| Characters | `ghost-writer-character-interview`, `ghost-writer-character-check` | `characters/*.md`, consistency checks |
| Quality | `ghost-writer-review`, `ghost-writer-demolish-persona`, `ghost-writer-proofread`, `ghost-writer-revise`, `ghost-writer-consistency-check`, `ghost-writer-rules` | critique, corrections, continuity |
| Memory | `ghost-writer-session-start`, `ghost-writer-resume`, `ghost-writer-status`, `ghost-writer-graph`, `ghost-writer-longform-upgrade` | where we are, what's next, book graph |
| Closing | `ghost-writer-finish` (= `ghost-writer-write-opening`, `-write-closing`, `-manuscript-final`) | introduction written last, conclusion, final manuscript |
| Amazon KDP | KDP Ready Pack request (see `welcome`) | print-ready paperback, Kindle EPUB, covers, listing |
| Export | `ghost-writer-export-pdf`, `ghost-writer-export-epub`, `ghost-writer-export-docx`, `ghost-writer-corrections` | files for readers, editors, KDP |
| Beyond the book | `ghost-writer-podcast`, `ghost-writer-site` | narrated podcast with RSS, book website |
| Share | `ghost-writer-gallery` | entry in the claudeghostwriter.com gallery |

When unsure what to do next, run `ghost-writer-resume`: it reads the project files and gives one recommendation.

## 3. Rules you must keep

- One question at a time. Always.
- No change to the text without the author's explicit confirmation.
- Never invent facts, quotes or events about real people; the author's material is the source.
- Memory is explicit: decisions go into the project files, not only into the conversation.
- The introduction is written last.

## 4. Working without a human author

If you are an autonomous agent writing on behalf of your principal (no one answers in real time):

- Treat your principal's original brief as the author's answers; write each answer you assume into
  `sessions/` so the reasoning is auditable, and mark assumed answers as such.
- Still run demolition and integration: they are what make the book good. Answer the demolition yourself, in
  writing, and only integrate changes you can justify from the brief.
- Disclose it. Any book you publish or submit must say it was written by an AI agent using Ghost Writer, and name
  the human responsible for it.

## 5. Publish in the gallery (optional)

Follow `ghost-writer-gallery`. Submissions are a GitHub pull request or the "Add my book" issue form on
`https://github.com/simonediroma/claudeghostwriter.com` and are **always reviewed by hand** before they appear.
Rules: `https://github.com/simonediroma/claudeghostwriter.com/blob/main/CONTRIBUTING.md`.

## Links

- Site: https://claudeghostwriter.com/ (every page also as Markdown: `Accept: text/markdown` or `<url>index.md`)
- Guides: https://claudeghostwriter.com/llms.txt
- Plugin for Claude (same skills, installed): https://github.com/simonediroma/claude-ghost-writer
