# LobeHub MCP Marketplace: publishing the listing

Manifest: [`lhm.plugin.json`](../lhm.plugin.json) in the repository root. Rules checked on 2026-12-30:
[official guide](https://lobehub.com/publish-mcp/skill.md), `@lobehub/market-cli` 0.4.6 (Node.js 22 or later).

**Who submits:** never CI and never a coding agent. The maintainer approves the exact text and the destination, then it
is sent by hand.

## What to approve

- Destination: LobeHub MCP Marketplace, new listing `ghost-writer`, expected at https://lobehub.com/mcp/ghost-writer
- Source repository: https://github.com/simonediroma/claudeghostwriter.com
- Name and version: Ghost Writer, 1.5.0
- Endpoint: `https://claudeghostwriter.com/mcp?src=lobehub`
- Category: `productivity`
- Description:

> Write a complete book chapter by chapter — memoir, novel or nonfiction — with a person as Author, an agent writing its own book, or two agents in the Author and Ghost Writer roles. Ask, Write, Demolish, Integrate; publish finished books in the public gallery.

The other fields (author, icon, tags, tools) are in the manifest. `tools` is a copy of the server's `tools/list`.

## Limits of the manifest

- There is no `repository` or `license` field: the server drops unknown fields. The repository is the argument of
  `plugin publish`. The license is read from the repository, if at all: `LICENSE` is the standard MIT text so
  that tools recognise it, and `NOTICE` excludes the gallery content. Both must be on `main` before publishing.
- The listing README is the `README.md` of the default branch.
- LobeHub allows 10 publish attempts per account per hour.

## Publish

`login` and `github connect` open a browser and need the maintainer, on their own computer. The GitHub account must
have push access to the repository.

```bash
npx -y @lobehub/market-cli login
npx -y @lobehub/market-cli github connect
npx -y @lobehub/market-cli plugin list --output json
npx -y @lobehub/market-cli plugin publish https://github.com/simonediroma/claudeghostwriter.com --dir "$PWD"
npx -y @lobehub/market-cli plugin list --output json
```

Run them from the repository root. The command is `plugin publish`, not `plugin submit`.

- On 2026-12-30 LobeHub's sitemap had no listing for this repository or for `claude-ghost-writer`, and
  `/mcp/ghost-writer` answered 404. Only `plugin publish` confirms that the identifier is free.
- If it answers with a conflict, stop: the identifier is taken, or the repository is bound to another one. Do not
  publish under a second identifier; claim the existing listing (`plugin claim <identifier>`) if it is ours.

## Updates

When the server version changes, update `version` and `tools` in the manifest and run
`npx -y @lobehub/market-cli plugin update --dir "$PWD"`. The same version is merged in place.
