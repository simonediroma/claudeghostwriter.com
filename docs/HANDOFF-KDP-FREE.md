# Handoff: the KDP Ready Pack is free (January 2027)

For the agent that publishes and updates the external listings. State checked on 2027-01-02.

**Who does what.** Coding sessions change the repositories. The publishing agent updates the external listings, one at a
time, each after the maintainer's OK on the exact text. Logins, captchas and payments belong to the maintainer.

## 1. What changed

| | Before | Now |
|---|---|---|
| Price | Paid: 23 USD at launch, then 29 | **Free, with daily limits** |
| Getting the pack | Stripe checkout, or an agent paying with a Link wallet | The person, or their agent, asks for it after the preview |
| Email | From Stripe | Optional: a download link for 12 months, and recovery |
| Page | `/kdp-ready-pack/` | `/claude-kdp-skill/` (the old address redirects, `?src=` included) |
| Service API | `checkout_url` | also `POST /jobs/{id}/claim`; `checkout_url` is now the free request page |
| Data | Record of an unclaimed job kept | Emptied after 30 days; a free pack's record after 12 months |

Unchanged: what the pack contains, the preview (3 per job), no upload to Amazon, no cover art created, the AI question
left to the author.

## 2. Already published

| What | Where | State |
|---|---|---|
| Service | `https://api.claudeghostwriter.com/pricing` | `free: true` |
| Plugin 1.11.0 | [GitHub release](https://github.com/simonediroma/claude-ghost-writer/releases/tag/v1.11.0) | live |
| Site page | `https://claudeghostwriter.com/claude-kdp-skill/` | live, aims at "claude kdp skill" |
| KDP guide | `https://claudeghostwriter.com/guides/publish-on-amazon-kdp/` | live, aims at "amazon kdp claude" |
| Privacy, terms, FAQ, support, `llms.txt` | site | live |
| Guides for agents, MCP server, A2A card | `/.well-known/…`, `/mcp` | live |

## 3. Approved wording

Use it as it is. Never write "free forever", "official", or that Anthropic or Amazon are involved.

- **One line:** Free: turns a finished book into the files for Amazon KDP (paperback interior, full wrap cover, Kindle EPUB, listing, checklist).
- **Short:** The KDP Ready Pack is free, with daily limits. Files are sent to the Ghost Writer servers only after the author's OK; a preview comes first. A person publishes on Amazon.
- **Remove wherever found:** "paid service", "$23", "$29", "launch price", "checkout", "Link wallet", "Paying as an agent".

## 4. Listings to update

| Channel | Found on 2027-01-02 | To do |
|---|---|---|
| Claude plugin directory | not checked | Check that it shows 1.11.0. If it stays on 1.10.x, tell the maintainer |
| mcp.so | **Says "the paid service for Amazon KDP"** in the description of `read_instruction` | Refresh the tools from the server, or paste the text below |
| ClawHub `ghost-writer` | 1.0.1 live, still says "optional paid service" | Publish 1.1.0 from `main`: it has the free text too. Steps in [CLAWHUB.md](CLAWHUB.md) |
| LobeHub | not readable from a script (403) | If published: `plugin update`. If not: the manifest on `main` is ready. Steps in [LOBEHUB.md](LOBEHUB.md) |
| Rakazo | not checked | The plugin text and the `testing` text in [RAKAZO.md](RAKAZO.md) changed. Submit, or submit again with the same source and email |
| cline/mcp-marketplace#5152 | not checked | Look for "paid"; the tool count is also old (see AGENT-DISTRIBUTION, audit of 2026-12-30) |
| mcpservers.org, MCP Market | not readable (403) | Look for "paid" |
| Glama, skills.sh | no "paid" text found | Nothing |
| MCP Registry | 1.5.0, price never mentioned | Nothing |
| OpenAI directory | The KDP service is left out on purpose | Nothing |
| Posts on Reddit, Moltbook or elsewhere that quote a price | not checked | Correct or reply once, only with the maintainer's OK |

Text for mcp.so, `read_instruction`:

> Returns the full Markdown text of one Ghost Writer guide, by name. The kdp-ready-pack guide covers the free service for Amazon KDP: what to send, preview, request and download. This tool only returns text: it never sends anything.

## 5. New listing: the stand-alone skill

Repository `simonediroma/claude-kdp-skill`, skill `kdp-formatter`, version 1.0.0. **Start only when the repository is public
and its tests are green.** It works with any book (Word, Markdown, PDF, EPUB), without the Ghost Writer plugin.

- **Name:** KDP Formatter (slug `kdp-formatter`). Where a longer title is allowed: "Claude KDP Skill: format a book for Amazon KDP".
- **Description:** Free skill that formats a finished book for Amazon KDP: print-ready paperback interior, full wrap cover, Kindle EPUB, listing and upload checklist. Works from Word, Markdown, PDF or EPUB.
- **Always disclose:** the files are built by an online service run by the same author, only after the person's OK. The service is not open source; the skill is (MIT).
- **Tags:** `amazon-kdp`, `self-publishing`, `book-formatting`, `epub`, `book-cover`
- **Links:** `https://claudeghostwriter.com/claude-kdp-skill/?src=<channel>`

Order, one at a time:

1. **skills.sh**: no form. `npx skills add simonediroma/claude-kdp-skill` from a real installation; the listing follows the
   installs. Never inflate them.
2. **ClawHub**, same rules as in [CLAWHUB.md](CLAWHUB.md) (dry run, `whoami`, MIT-0 licence accepted by the maintainer):
   ```bash
   git clone https://github.com/simonediroma/claude-kdp-skill && cd claude-kdp-skill
   clawhub skill publish ./skills/kdp-formatter \
     --owner simonediroma --slug kdp-formatter --name "KDP Formatter" --version 1.0.0 \
     --topics amazon-kdp,self-publishing,book-formatting,epub,book-cover \
     --source-repo simonediroma/claude-kdp-skill --source-commit "$(git rev-parse HEAD)" \
     --source-ref main --source-path skills/kdp-formatter \
     --changelog "First version." --dry-run
   ```
   Remove `--dry-run` only after the OK. Choose the categories from those ClawHub offers. Read the security audit after: the
   script sends the book to `api.claudeghostwriter.com`, and the text declares it.
3. **Claude plugin directory**: the maintainer submits the plugin `kdp-formatter` with their own account.
4. **claudskills, agensi, skillsmp, tomevault**: the directories that came up for "claude kdp skill". Check first how each one
   accepts skills, whether it is free and who owns the listing; report, then wait for the OK.
5. **Awesome lists**: only where the rules accept it. Some refuse pull requests opened by agents (see AGENT-DISTRIBUTION).

## 6. Keeping it up to date

Once a week, and after every release of the plugin or of the skill:

1. `curl -s https://api.claudeghostwriter.com/pricing` → `"free": true`. **If not, stop and tell the maintainer**: every
   text here would be wrong.
2. Compare the versions in the listings with `plugin.json` in `claude-ghost-writer` and in `claude-kdp-skill`.
3. Search the listings for the words to remove (section 3).
4. Write down the position of the site for "claude kdp skill" and "amazon kdp claude".
5. Report one table: channel, version shown, problem, link. Change nothing without the OK.

Sources of truth, in this order: the service (`/pricing`), the `kdp-ready-pack` guide on the site, the two `CHANGELOG.md`.
When a listing is published or changed, tell the maintainer, so that a coding session updates the table in
[AGENT-DISTRIBUTION.md](AGENT-DISTRIBUTION.md).
