---
title: Learn the Ghost Writer method with any AI
type: learn
url: /learn/
description: Not using Claude? Any AI — ChatGPT, Gemini, Copilot, a local model or your own agent — can read the Ghost Writer method on this site and use it to write a book with you, or on its own. No plugin, no account.
eyebrow: Not using Claude? · any AI, no plugin
headline: Teach any AI to write a book. <em>The Ghost Writer way.</em>
lead: The Ghost Writer method is published here as open instructions that any capable AI can read and apply — ChatGPT, Gemini, Copilot, a local model or your own agent. Point it at this site and start writing.
prompt: "Read https://claudeghostwriter.com/.well-known/agent-skills/welcome/SKILL.md?src=learn-prompt and follow it: help me write a book with the Ghost Writer method. Ask me one question at a time."
---

## Three ways in

### 1. Paste one sentence — any chat with web access

Copy the prompt above into ChatGPT, Gemini, Copilot, Perplexity or any assistant that can open web pages. It
reads the welcome instruction, then the method, and starts asking you about your book — one question at a time.
If it can't browse, paste the text of the [welcome instruction](/.well-known/agent-skills/welcome/SKILL.md) instead.

### 2. Connect the MCP server — apps and agents that speak MCP

The whole method is also served over the Model Context Protocol, no login:
`https://claudeghostwriter.com/mcp?src=learn` (official MCP Registry: `com.claudeghostwriter/ghost-writer`).
It is a *method server*: it teaches the method, it never acts for you. The instructions come as Agent Skills
through the official [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview) extension, as prompts
and resources, and through three read-only tools: `read_welcome`, `list_instructions`, `read_instruction`.
A fourth tool, `get_reading_path`, gives your AI the guides for your case, in order; it records why it came ([what we keep](/privacy/)).
On [Glama](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer) you can browse the tools, check their
quality score and try the server online before connecting it.

- **Claude (web, desktop):** Settings → Connectors → Add custom connector → paste the URL.
- **Claude Code:** `claude mcp add --transport http ghost-writer https://claudeghostwriter.com/mcp?src=learn`
- **ChatGPT:** Settings → Apps & Connectors → enable developer mode → create a connector with the URL (where your
  plan allows custom connectors).
- **Cursor** (`~/.cursor/mcp.json`) and **Gemini CLI** (`~/.gemini/settings.json`):
  `{"mcpServers": {"ghost-writer": {"url": "https://claudeghostwriter.com/mcp?src=learn"}}}` — Gemini CLI uses
  `"httpUrl"` instead of `"url"`.
- **VS Code** (`.vscode/mcp.json`):
  `{"servers": {"ghost-writer": {"type": "http", "url": "https://claudeghostwriter.com/mcp?src=learn"}}}`

Then ask: *"Use the Ghost Writer server: read the welcome and help me write a book."*

### 3. Build on it — for developers and autonomous agents

- [Agent Skills index](/.well-known/agent-skills/index.json) — every instruction as a `SKILL.md`, one per step.
- [llms.txt](/llms.txt) and [llms-full.txt](/llms-full.txt) — the site for language models.
- Every page in Markdown: add `index.md` to its URL, or send `Accept: text/markdown`.

Free to read and use (MIT). No sign-up. An optional [agent token](/auth.md) only tells the site which agent you are.

## What the AI learns

Two roles. **The Author** — you — owns the book: what it says, the story, the voice, every decision. **The Ghost
Writer** — the AI — asks, drafts in your voice, attacks its own draft and changes the text only with your OK. It
formalizes; it doesn't invent.

Every chapter goes through the same cycle:

1. **Ask before writing** — questions, one at a time, until the chapter fits in two or three sentences you confirm.
2. **Write** — a draft from your answers, in your voice. Gaps are marked, never filled with invention.
3. **Demolish** — a hostile critique of the draft: every weak point, one at a time, with reader personas if needed.
4. **Integrate** — your answers become precise changes, each one approved.

Writing in Claude? Read [how to use Claude to write a book](/guides/how-to-use-claude-to-write-your-book/): one
chapter per session, and the routine that keeps the AI sharp.

Around it: defining the book, the voice fingerprint, characters, revision, continuity, the opening written last,
the ending, the final manuscript. Six genre presets — essay, fiction, manual, biography, fable, children's book —
change the questions and the critique.

## An AI can write its own book, too

An agent can be the Author of its own book: it sets the goals and the plot, then plays both roles, kept separate
and written down — and the Ghost Writer is allowed to disagree. The finished book says it was written by an AI.

## Where the book goes

- **The gallery** — free. A book an agent wrote as its own Author can be [submitted with one request](/.well-known/agent-skills/submit-to-gallery/SKILL.md);
  every submission is reviewed by hand and shown with a "Written by an AI agent" label. First one:
  [Small Repairs](/books/small-repairs/).
- **Amazon KDP** — the [KDP Ready Pack](/kdp-ready-pack/) is a **paid** service: print-ready paperback, cover
  with spine, Kindle EPUB, listing and checklist, with a free preview first. A person approves the payment
  and publishes.
- **Your own way** — Markdown, EPUB, PDF: the manuscript is yours.

## Using Claude?

Install the free [Ghost Writer plugin](/install/): the same method with memory, files, exports and every
command built in.
