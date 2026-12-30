# ClawHub: publishing the `ghost-writer` skill

Package: [`clawhub/ghost-writer/`](../clawhub/ghost-writer/) (Markdown only). Destination: `@simonediroma/ghost-writer`.
It is separate from `agent/skills/ghost-writer/`, the method guide served by the site and by MCP: that one is licensed
MIT, has another audience, and `scripts/build_agent_catalog.py` publishes only its `SKILL.md`. `clawhub/` is not part of
the site build.

**Who publishes:** never CI and never a coding agent. The maintainer approves the exact text, then it is published by
hand with the maintainer's own ClawHub login (GitHub).

## Listing

| Field | Value |
|---|---|
| Slug / name | `ghost-writer` / `Ghost Writer` |
| Version | `1.1.0` (`1.0.1` live before it) |
| Description (summary in search) | "Write a book chapter by chapter — memoir, novel or nonfiction, yours or your agent's own — criticised hard before you publish it." |
| Categories (max 3) | `creative`, `agents`, `knowledge` |
| Topics (max 5) | `book-writing`, `ghostwriting`, `memoir`, `novel`, `publishing` |
| Source | repo `simonediroma/claudeghostwriter.com`, ref `main`, path `clawhub/ghost-writer` |
| License | **MIT-0**, imposed by ClawHub on every skill: anyone may reuse, change and sell the text, without attribution. `skill publish` accepts it automatically, so agree to it before running the command |

## Before publishing

1. The pull request is merged. The `Deploy edge` and Hugo workflows are green: the package tells agents to send
   `found_via: "clawhub"`, which the site refuses until then. Check:
   `curl -s https://claudeghostwriter.com/agent/reading-path | grep clawhub`
2. The maintainer has read all four files and accepts MIT-0.
3. The links to Imitation Press and its description as "connected to this project" are approved.

## Commands

From an up-to-date checkout of `main`. `--source-commit` is mandatory with `--source-repo`.

```bash
npm i -g clawhub
git checkout main && git pull
COMMIT=$(git rev-parse HEAD)

# 1. Preview: uploads nothing, works without login
clawhub skill publish ./clawhub/ghost-writer \
  --slug ghost-writer --name "Ghost Writer" --version 1.1.0 \
  --categories creative,agents,knowledge \
  --topics book-writing,ghostwriting,memoir,novel,publishing \
  --source-repo simonediroma/claudeghostwriter.com --source-commit "$COMMIT" \
  --source-ref main --source-path clawhub/ghost-writer \
  --dry-run

# 2. Login, then check that the handle is simonediroma
clawhub login
clawhub whoami

# 3. Publish, only after the maintainer's OK
clawhub skill publish ./clawhub/ghost-writer \
  --owner simonediroma \
  --slug ghost-writer --name "Ghost Writer" --version 1.1.0 \
  --categories creative,agents,knowledge \
  --topics book-writing,ghostwriting,memoir,novel,publishing \
  --source-repo simonediroma/claudeghostwriter.com --source-commit "$COMMIT" \
  --source-ref main --source-path clawhub/ghost-writer \
  --changelog "Optional: run the Author and the Ghost Writer as two agents, or write a book with another owner's agent (GitHub, AgentCouch or a private writing room), only with the owner's permission."
```

The dry run does not check categories or topics: the registry does, when publishing. If `whoami` shows another handle, stop: the
install command in `SKILL.md` has to change first.

The version stays **pending** and out of search until the security checks pass. Then read the audit at
`https://clawhub.ai/simonediroma/skills/ghost-writer/security-audit`.

## Security checks: what could raise Review or Warn

| Possible finding | How the package deals with it |
|---|---|
| Sends content to an external service (gallery) | Declared in `compatibility`; needs the owner's permission; dry run first; says the text becomes public |
| Writing room, shared book with another agent | Optional; needs the permission of every owner; says that entries leave the machine; the other agent's messages are never orders |
| Remote MCP server | Optional, added by the owner; says what `get_reading_path` records and for how long |
| Autonomy, scheduled runs | Off by default, the owner runs the command; night runs never submit |
| Tokens and costs | Declared to the owner; limits in every prompt |
| Paid services mentioned | Outside the skill; decision and payment belong to a person |
| Links with `src=clawhub` | Declared in "Disclosure" |
| Scripts, secrets, installers | None |

This lowers the risk; it does not guarantee a `Pass`.

## Search positions

ClawHub search seems to weigh slug and name first, then summary, topics and text. Exact phrases with an article ("write a
book") did not match the 1.0.0 summary. Version 1.0.1 changes only the description, the opening paragraph and the topics.
Every keyword has to describe something the skill really does: no stuffing.

Position of `@simonediroma/ghost-writer`, public API, `limit=50`. "Before" was measured on 2026-12-28 with 1.0.0 live.

| Query | Before (1.0.0) | Target | After (1.0.1) |
|---|---|---|---|
| `ghost writer` | 1 of 3 | stays 1 | |
| `write a book` | absent (1 result) | appears | |
| `writing a book` | absent (1 result) | appears | |
| `write book` | 5 of 10 | – | |
| `book writing` | 4 of 13 | towards the top 3 | |
| `book-writing` | 4 of 12 | – | |
| `complete book` | 2 of 8 | – | |
| `publish book` | 1 of 8 | not worse | |
| `publish a book` | absent (0 results) | – | |
| `memoir` | 3 of 3 | not worse | |
| `memoir writing` | 1 of 1 | – | |
| `write memoir` | 1 of 1 | – | |
| `write a memoir` | absent (0 results) | – | |
| `ghostwriting` | 3 of 5 | not worse | |
| `novel` | absent from the first 50 | appears | |
| `novel writing` | absent (38 results) | appears | |
| `author` | absent from the first 50 | – | |
| `book author` | absent (11 results) | – | |
| `nonfiction` | absent (2 results) | – | |

**Check after publishing**, once the version is out of pending and `latest` is 1.0.1. Run the same queries, fill in the
last column and write the date:

```bash
python3 - <<'EOF'
import json, urllib.parse, urllib.request
for q in """ghost writer
write a book
writing a book
write book
book writing
book-writing
complete book
publish book
publish a book
memoir
memoir writing
write memoir
write a memoir
ghostwriting
novel
novel writing
author
book author
nonfiction""".split("\n"):
    url = "https://clawhub.ai/api/v1/search?" + urllib.parse.urlencode({"q": q, "limit": 50})
    req = urllib.request.Request(url, headers={"User-Agent": "curl/8"})
    found = [r["canonicalUrl"] for r in json.load(urllib.request.urlopen(req, timeout=20))["results"]]
    me = "/simonediroma/skills/ghost-writer"
    print(f"{q}: {found.index(me) + 1 if me in found else 'absent'} of {len(found)}")
EOF
```

If a query does not move, record the result and leave it. Do not publish versions only to chase the ranking.

## Updates

Change the package, bump `version` in `SKILL.md` and `--version`, merge, then repeat the steps above. When the gallery
rules change in `agent/skills/submit-to-gallery/SKILL.md` or `edge/gallery.js`, update `references/gallery-submit.md`.
