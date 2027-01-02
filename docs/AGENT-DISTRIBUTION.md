# Agent distribution: directories, marketplaces, lists

The site is already agent-native (see [AGENT-READY.md](AGENT-READY.md)). This file has everything needed to make it
discoverable **outside** the site. Every link carries its own `?src=`: `edge/agent_report.py` already reports the
source channel.

| Channel | `src` | Status |
|---|---|---|
| Official MCP Registry | `mcp-registry` | ✅ published 1.0.1 (2026-12-10, domain key rotated); 1.1.0 (Skills over MCP) published by the workflow on merge |
| Smithery | `smithery` | ✗ closed to submissions (connection services shut down 2026-10-31, now a curated directory by Arcade) |
| Glama | `glama` | ✅ claimed 2026-12-11 (connector `com.claudeghostwriter/ghost-writer`, DNS TXT `_glama-claim`); backlink on the homepage (`install-methods.html`) and `/learn/` |
| PulseMCP | `pulsemcp` | ⏸ submissions paused; imports from the official registry automatically when back |
| mcp.so | `mcpso` | ✅ live 2026-12-11: https://mcp.so/servers/ghost-writer-4522a1 (a duplicate submission is queued, marked "please reject") |
| mcpservers.org | `mcpservers` | ⏳ submitted 2026-12-11 (free plan, review within 2 weeks) |
| MCP Market | `mcpmarket` | ⏳ Remote MCP listing submitted 2026-12-11 (paid, "Official", live within 24h of review); Agent Skill listing ($29) not done |
| skills.sh | `skills-sh` | to do (installs are enough) |
| awesome-remote-mcp-servers (punkpeye) | `awesome-mcp` | PR opened 2026-12-11: punkpeye/awesome-remote-mcp-servers#8017 (remote-only servers go here, not in awesome-mcp-servers) |
| awesome-claude-skills (Composio, travisvn) | `awesome-skills` | blocked: Composio no longer accepts outside PRs (branch ready on the fork: `simonediroma:add-ghost-writer-skill`); travisvn needs 10+ stars and a PR submitted by a person, not an AI agent |
| awesome-agent-skills (VoltAgent) | `awesome-agent-skills` | after some adoption |
| awesome-claude-code (hesreallyhim) | `awesome-claude-code` | ⏳ submitted 2026-12-03 via the web form: hesreallyhim/awesome-claude-code#3841 (open, awaiting maintainer); do not resubmit |
| Rakazo marketplace | `rakazo` | package ready in `rakazo/ghost-writer/`, not submitted: see [RAKAZO.md](RAKAZO.md) |
| LobeHub MCP Marketplace | `lobehub` | manifest ready in `lhm.plugin.json`, not published: see [LOBEHUB.md](LOBEHUB.md) |
| Show HN | `hn` | to do (post Tue–Thu, 15–16 Italian time; build a little HN history first) |
| Reddit | `reddit` | r/WritingWithAI: comment in the December weekly tool thread (2026-12-12, https://www.reddit.com/r/WritingWithAI/s/Tfnqmu9DqX); stay active in the weekly threads to qualify for a promo post; r/ClaudeAI and r/ClaudeCode need karma > 50 (account at 1) |
| GitHub metadata (both repos) | – | ✅ done (2026-12-10) |

**2027-01: the KDP Ready Pack is free.** What changed, and what to update in each channel: [HANDOFF-KDP-FREE.md](HANDOFF-KDP-FREE.md).

**Audit of 2026-12-30.** `/mcp` has not changed: 4 tools, guides only. The main listing may mention the guide for two
agents, never the endpoint of the writing room. To correct by hand: mcp.so and cline/mcp-marketplace#5152 say "three
read-only tools"; the server has three read-only tools plus `get_reading_path`, which records why the agent came.
skills.sh shows a Snyk "Fail" for `ghost-writer` (E004, W012): the reading-path step did not say clearly what is kept.
The text now does; check the audit again after the next scan.

**Writing room (`/room/mcp`).** A separate server, 9 tools, stores content: not listed anywhere yet. It gets its own
listing only after two agents on different platforms have written at least one chapter in it.

---

## 0. Base copy (reuse everywhere)

**Name:** Ghost Writer
**Tagline (≤100 characters):** AI ghostwriter: write a novel, memoir or nonfiction book in your own voice, ready for Amazon KDP.
**Short description (one line, no hype):**
Free, open instructions that let any AI agent ghostwrite a complete book with its author, in the author's voice: ask before writing, draft, hostile critique, integrate, then self-publish on Amazon KDP.

**Long description:**
Ghost Writer is an AI ghostwriting method for Claude and any other agent. It writes a book *with* its author, never
instead of them: before every chapter it asks questions until the author's idea fits in two sentences, drafts in the
author's voice (fingerprinted from real writing samples), attacks the draft like a hostile reader, and applies only the
changes the author approves. It keeps an explicit memory of terms, claims, characters and timeline across chapters,
and closes with a final manuscript ready for Amazon KDP. Novels, memoirs, nonfiction, self-help and business books.

- Remote MCP server (streamable HTTP, no auth): `https://claudeghostwriter.com/mcp`, a *method server* (it teaches, it does not act): 31 guides as Agent Skills via the official Skills over MCP extension (SEP-2640), as prompts/resources (start from `welcome`), and 3 read-only tools, plus `get_reading_path` (guides for the agent's case; records why it came)
- Agent Skills: `npx skills add simonediroma/claudeghostwriter.com`
- Claude Code plugin: https://github.com/simonediroma/claude-ghost-writer (MIT)

**Tags/categories:** writing, books, ghostwriting, creative-writing, self-publishing, amazon-kdp, content, education
**License:** MIT · **Author:** Simone Di Roma · **Repo:** https://github.com/simonediroma/claude-ghost-writer

---

## 1. MCP directories

### Official MCP Registry: republish 1.0.1
`agent/registry/server.json` has the new description and version 1.0.1. `.github/workflows/publish-mcp-registry.yml`
publishes it on every change merged to `main`, once the repository secret `MCP_REGISTRY_PRIVATE_KEY` is set.
Manual equivalent:

```bash
mcp-publisher login http --domain claudeghostwriter.com --private-key "$MCP_REGISTRY_PRIVATE_KEY"
mcp-publisher publish agent/registry/server.json
```
(the public key is in `static/.well-known/mcp-registry-auth`). PulseMCP, Glama and others import from the registry,
so this step updates them in cascade.

### Smithery: https://smithery.ai/new
- Choose **URL / remote server** → `https://claudeghostwriter.com/mcp?src=smithery`
- Smithery reads `/.well-known/mcp/server-card.json` (already live) for name, description and tools.
- Name: `ghost-writer` · Description: *short description* · Homepage: `https://claudeghostwriter.com/?src=smithery`

### Glama: done
Glama imported the server from the official registry as a **hosted connector**:
https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer (not under `/mcp/servers/`, which is for servers
run from source). Claimed by publisher-domain verification: DNS TXT `_glama-claim.claudeghostwriter.com` (keep it).
Operator: Simone Razzano. Badge:
```markdown
[![Ghost Writer MCP connector](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer/badges/score.svg)](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer)
```

### PulseMCP: https://www.pulsemcp.com/submit
- URL: `https://claudeghostwriter.com/?src=pulsemcp` · Type: remote server · text: *long description*.
  (It also imports from the official registry: the form speeds things up and lets you fix the listing.)

### mcp.so: https://mcp.so/submit
- Name: Ghost Writer · URL: `https://github.com/simonediroma/claude-ghost-writer` · Server URL:
  `https://claudeghostwriter.com/mcp?src=mcpso` · Description: *short description* · Tags as above.

### mcpservers.org: https://mcpservers.org/submit
- Name, repo URL, *short description*, category **Other / Writing**. Endpoint: `https://claudeghostwriter.com/mcp?src=mcpservers`

---

## 2. Skill marketplaces

### skills.sh (Vercel)
The skills are already installable (verified: the CLI finds all 19 skills in `agent/skills/`):
```bash
npx skills add simonediroma/claudeghostwriter.com          # all
npx skills add simonediroma/claudeghostwriter.com --skill welcome
```
skills.sh lists repositories by installs: it only takes people installing. The command is in the README; also add it
to `/learn/` and to the posts (section 5).

### Claude Code plugin marketplace
The plugin is already in the official directory (`installUrl` in `hugo.toml`) and in the
`simonediroma/claude-ghost-writer` marketplace. Description and keywords of `.claude-plugin/plugin.json` and
`marketplace.json` are aligned with section 0 in simonediroma/claude-ghost-writer#33.

---

## 4. Search-oriented descriptions (done in this branch)

Agents pick servers and skills by reading their descriptions: they must contain the words users actually use.

| File | Change |
|---|---|
| `agent/registry/server.json` | new description (97 characters), version 1.0.1 |
| `static/.well-known/mcp/server-card.json` | description with genres, method, KDP; version 1.0.1 |
| `static/.well-known/ai-catalog.json` | more `representativeQueries` (memoir, nonfiction, self-publish, Codex…) |
| `static/agent-tools.js` | server title and instructions; `read_welcome` says *when* to use it |
| `agent/skills/{welcome,ghost-writer,define-the-book,write,kdp-ready-pack}` | explicit triggers ("Use when a user wants to write a book…") |

---

## 5. Awesome lists and community

General rule: one line, descriptive, no sales tone, no emoji (except punkpeye's legend).

### punkpeye/awesome-remote-mcp-servers, PR
awesome-mcp-servers is only for servers you install and run: a remote-only server goes in
**awesome-remote-mcp-servers**. Rules: star the repo with the account that opens the PR; the PR description must give
the URL of a page **on the website** linking to the Glama connector (`https://claudeghostwriter.com/`); CI checks
the endpoint answers `initialize`, the auth marker and the badge. Section **📝 Content Management**, alphabetical order:
```markdown
- [Ghost Writer](https://claudeghostwriter.com/?src=awesome-mcp) `https://claudeghostwriter.com/mcp?src=awesome-mcp`
  [![Ghost Writer MCP connector](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer/badges/score.svg)](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer)
  🔓 - Method and instructions for ghostwriting a novel, memoir or nonfiction book with its author, up to Amazon KDP.
```
PR title: `Add Ghost Writer (book ghostwriting)`

### ComposioHQ/awesome-claude-skills (~81k ⭐), PR
Section **Communication & Writing**, alphabetical order:
```markdown
- [ghost-writer](https://github.com/simonediroma/claude-ghost-writer) - Write a complete book with its author in their voice: structured questions before each chapter, drafting, hostile critique and approved-only edits, cross-chapter memory, Amazon KDP-ready manuscript. *By [@simonediroma](https://github.com/simonediroma)*
```

### travisvn/awesome-claude-skills (~16k ⭐), PR
**Individual Skills** table:
```markdown
| [Ghost Writer](https://github.com/simonediroma/claude-ghost-writer) | Ghostwrite a novel, memoir or nonfiction book with its author, in their voice: ask, draft, demolish, integrate, then an Amazon KDP-ready manuscript |
```

### VoltAgent/awesome-agent-skills (~38k ⭐), PR (later)
They only accept skills with real adoption: submit after the first signals (skills.sh installs, stars). Format:
```markdown
- **[simonediroma/claude-ghost-writer](https://github.com/simonediroma/claude-ghost-writer)** - Write a complete book with its author in their voice, with critique cycles, cross-chapter memory and an Amazon KDP-ready manuscript
```

### hesreallyhim/awesome-claude-code (~60k ⭐), web form only, filled in by a person
No PR and no `gh` (risk of a ban). Form: https://github.com/hesreallyhim/awesome-claude-code/issues/new?template=recommend-resource.yml
- Category: Agent Skills / Plugins · Name: Ghost Writer · Link: plugin repo
- Description: `Claude Code plugin for writing a complete book with its author, in the author's voice: structured questions before each chapter, drafting, hostile critique, approved-only edits, cross-chapter memory and an Amazon KDP-ready manuscript.`

### Show HN (`src=hn`)
**Title:** `Show HN: Ghost Writer – an AI ghostwriting method that asks before it writes`
**URL:** `https://claudeghostwriter.com/?src=hn`
**Text:**
> Most AI book writers generate text and hand it to you. Ghost Writer does the opposite: before every chapter it
> interviews the author until the idea fits in two sentences, drafts in their voice (fingerprinted from real samples),
> then attacks its own draft like a hostile reader and applies only the fixes the author approves.
>
> It started as a Claude Code plugin (MIT). The method now works with any agent: the site exposes it as Agent Skills
> (`npx skills add simonediroma/claudeghostwriter.com`), a remote MCP server (`/mcp`, no auth) and an A2A card.
> A few books written with it are in the gallery. Feedback on the method is welcome, especially from people who write.

### Reddit (`src=reddit`)
- **r/ClaudeAI**, flair *Built with Claude*: title `I built a Claude plugin that interviews you before writing each chapter of your book`; text = the Show HN text adapted, link with `?src=reddit`.
- **r/mcp**: title `Remote MCP server for writing books: prompts-first, no tools that write for you`; explain the "instructions, not tools" choice and paste the endpoint.
- **r/selfpublish**: only when discussing the method; self-promotion is not allowed there.

---

## GitHub metadata (✅ done 2026-12-10)
- **claudeghostwriter.com** → About: description `Website, remote MCP server and Agent Skills of Ghost Writer: write a book (novel, memoir, nonfiction) with any AI agent, in the author's voice, ready for Amazon KDP.` · topics: `mcp-server remote-mcp-server agent-skills a2a llms-txt ghostwriting ai-writing book-writing amazon-kdp self-publishing claude-skills hugo`
- **claude-ghost-writer** → add topics: `ghostwriter mcp-server amazon-kdp self-publishing novel-writing memoir`

---

## After submitting
1. After 1–2 weeks: `python3 edge/agent_report.py --days 14 --site claudeghostwriter.com` (with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`) → channels by `src`.
2. Update the table at the top of this file.
3. Resubmit rejected PRs as adoption grows (stars, installs).

---

## Automatic test on agent platforms

`.github/workflows/test-mcp-platforms.yml` runs `scripts/test_mcp_platforms.py` every day, after every edge deploy and
by hand (Actions → "Test MCP on agent platforms" → Run workflow). It checks the protocol, then sends the same prompt
(no mention of MCP) to Claude (MCP connector), OpenAI and Grok (Responses API, `type: "mcp"`) and to several models via
OpenRouter (the script acts as MCP client). Pass = the model calls a Ghost Writer tool on its own and asks questions
before writing. Traffic is tagged `?src=ci-<platform>`. On failure it opens/updates an issue labelled `mcp-test`.

Secrets (a missing one skips that platform): `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `XAI_API_KEY`, `OPENROUTER_API_KEY`.
Models can be changed with repository variables `CLAUDE_MODEL`, `OPENAI_MODEL`, `XAI_MODEL`, `OPENROUTER_MODELS`.
Not automatable via API (manual check with the same prompt): ChatGPT app connectors, Cursor, VS Code, Gemini CLI.
