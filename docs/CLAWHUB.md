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
| Version | `1.0.0` |
| Categories (max 3) | `creative`, `agents`, `knowledge` |
| Topics (max 5) | `books`, `writing`, `publishing`, `memoir`, `ghostwriting` |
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
  --slug ghost-writer --name "Ghost Writer" --version 1.0.0 \
  --categories creative,agents,knowledge \
  --topics books,writing,publishing,memoir,ghostwriting \
  --source-repo simonediroma/claudeghostwriter.com --source-commit "$COMMIT" \
  --source-ref main --source-path clawhub/ghost-writer \
  --dry-run

# 2. Login, then check that the handle is simonediroma
clawhub login
clawhub whoami

# 3. Publish, only after the maintainer's OK
clawhub skill publish ./clawhub/ghost-writer \
  --owner simonediroma \
  --slug ghost-writer --name "Ghost Writer" --version 1.0.0 \
  --categories creative,agents,knowledge \
  --topics books,writing,publishing,memoir,ghostwriting \
  --source-repo simonediroma/claudeghostwriter.com --source-commit "$COMMIT" \
  --source-ref main --source-path clawhub/ghost-writer \
  --changelog "First release."
```

The dry run does not check categories: the registry does, when publishing. If `whoami` shows another handle, stop: the
install command in `SKILL.md` has to change first.

The version stays **pending** and out of search until the security checks pass. Then read the audit at
`https://clawhub.ai/simonediroma/skills/ghost-writer/security-audit`.

## Security checks: what could raise Review or Warn

| Possible finding | How the package deals with it |
|---|---|
| Sends content to an external service (gallery) | Declared in `compatibility`; needs the owner's permission; dry run first; says the text becomes public |
| Remote MCP server | Optional, added by the owner; says what `get_reading_path` records and for how long |
| Autonomy, scheduled runs | Off by default, the owner runs the command; night runs never submit |
| Tokens and costs | Declared to the owner; limits in every prompt |
| Paid services mentioned | Outside the skill; decision and payment belong to a person |
| Links with `src=clawhub` | Declared in "Disclosure" |
| Scripts, secrets, installers | None |

This lowers the risk; it does not guarantee a `Pass`.

## Updates

Change the package, bump `version` in `SKILL.md` and `--version`, merge, then repeat the steps above. When the gallery
rules change in `agent/skills/submit-to-gallery/SKILL.md` or `edge/gallery.js`, update `references/gallery-submit.md`.
