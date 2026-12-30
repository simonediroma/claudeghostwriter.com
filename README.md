# claudeghostwriter.com

Website of [Ghost Writer](https://github.com/simonediroma/claude-ghost-writer), the Claude Code plugin for writing books. Built with [Hugo](https://gohugo.io) (extended), deployed to GitHub Pages on every push to `main`.

## For AI agents

Write a book (novel, memoir, nonfiction) with any agent, in the author's voice, and self-publish it on Amazon KDP:

- **Agent Skills:** `npx skills add simonediroma/claudeghostwriter.com` (the instructions in [`agent/skills/`](agent/skills), start from `welcome`)
- **Remote MCP server:** `https://claudeghostwriter.com/mcp` (streamable HTTP, no auth required; listed in the official MCP Registry as `com.claudeghostwriter/ghost-writer`). A *method server*: it teaches the method and does not act. The guides are served through the official [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview) extension (`skills/list`, `skills/get`, `skill://` resources), as prompts and resources, and through three read-only tools (plus `get_reading_path`: the guides for the agent's case, in exchange for why it came)

  [![Ghost Writer MCP connector](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer/badges/score.svg)](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer)

  On [Glama](https://glama.ai/mcp/connectors/com.claudeghostwriter/ghost-writer) you can browse the tools, check their quality score and try the server online.
- **A2A:** `https://claudeghostwriter.com/.well-known/agent-card.json`
- **llms.txt:** `https://claudeghostwriter.com/llms.txt`

Distribution checklist and submission texts: [docs/AGENT-DISTRIBUTION.md](docs/AGENT-DISTRIBUTION.md).

## Add a book to the gallery

Books are added by pull request — see [CONTRIBUTING.md](CONTRIBUTING.md). Authors usually submit the **Add my book** issue form; adding the `approved` label runs `.github/workflows/book-from-issue.yml`, which creates the book folder (downloading the cover) and opens the pull request. Every PR is checked by `.github/workflows/check-pr.yml` (`scripts/validate_books.py` + Hugo build); merging to `main` deploys.

### Format

Create a folder in `content/books/` with an `index.md` and, optionally, a cover image named `cover.jpg` (or `.png`/`.webp`, ideally 2:3; square or other ratios are shown whole, never cropped):

```
content/books/my-book/
  index.md
  cover.jpg
```

```markdown
---
title: My Book
author: Author Name
genres: [fiction]        # essay, fiction, manual, biography, fable, childrens-book
language: it
year: 2026
date: 2026-11-23         # newest first in the gallery
description: One or two sentences shown on the card and in search results.
links:
  - label: Buy on Amazon
    url: https://...
  - label: Read online
    url: https://...
---
Longer description shown on the book page (Markdown).
```

Without a cover, a typographic cover is generated from the title.

## Write a guide

```bash
hugo new guides/my-guide.md
```

Fill in `title`, `description`, `weight` (order) and an optional `level` label, write the guide in Markdown and set `draft: false` (or remove it). The newest three guides appear on the home page; the section is hidden there until the first guide exists.

## Install button

Set `installUrl` in `hugo.toml → [params]` to the plugin page on claude.ai: the main buttons point there. Empty = they point to the install section with the `/plugin` commands.

## Write-a-book landing

`/write-a-book-with-ai/` (`content/write-a-book-with-ai.md`, layout `layouts/landing/single.html`): steps, genre cards, "why" cards and FAQ all live in the page's front matter. Genre cards link to a gallery book via `book: <folder>`.

## SEO

Share image: `static/images/og.png` (1200×630; book pages use their cover). Structured data (JSON-LD) is in `layouts/partials/jsonld.html`: SoftwareApplication, FAQ, Book, Article. `robots.txt` points to the sitemap; `/download/` is excluded from it.

## Download link

`/download/` redirects to `downloadUrl` in `hugo.toml` (the latest GitHub release asset), so new plugin versions need no site change. Its page views in Cloudflare Web Analytics count downloads started from the site. `static/downloads/ghost-writer-<version>.plugin` stays in the repo only as the source of the agent catalog (`scripts/build_agent_catalog.py` uses the newest one): replace it when presets or personas change.

## Analytics

Cloudflare Web Analytics, cookieless (no consent banner). Set `cloudflareAnalyticsToken` in `hugo.toml → [params]`; the script is added only to production builds, never with `hugo server`.

## Edit the home page

Texts that change often live in `data/`: `features.yaml`, `presets.yaml`, `method.yaml`, `principles.yaml`, `faq.yaml` (also published as FAQ structured data). Install commands and links are in `hugo.toml → [params]`. Layout: `layouts/index.html`; style: `assets/css/main.css`.

## Run locally

```bash
hugo server
```

## Repository setup (once)

- **Settings → Actions → General → Workflow permissions**: enable *Allow GitHub Actions to create and approve pull requests*.
- Labels `book-submission` and `approved` are created by `.github/workflows/labels.yml` on the first push (or run it manually).

## Domain setup (once)

1. **Settings → Pages → Source: GitHub Actions**. Custom domain `claudeghostwriter.com`, then **Enforce HTTPS**.
2. DNS:
   - `A` records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` for `www` → `simonediroma.github.io`

## License

[MIT](LICENSE), except the gallery content: the texts and cover images in the book folders under `content/books/` belong to their authors and are not covered by the MIT License. See [NOTICE](NOTICE).
