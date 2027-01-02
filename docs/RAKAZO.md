# Rakazo: submitting the `ghost-writer` plugin

Package: [`rakazo/ghost-writer/`](../rakazo/ghost-writer/): `plugin.json`, `mcp.json` (the public MCP server) and one
skill in Markdown. It sits next to `clawhub/` because it is a package for another platform, not part of the site build.
Its skill comes from [`clawhub/ghost-writer/`](../clawhub/ghost-writer/): when the method or the gallery rules change,
update both.

Rules checked on 2026-12-28: [build a plugin](https://rakazo.com/docs/build-a-plugin.md),
[submit](https://rakazo.com/plugins/submit.md).

**Who submits:** never CI and never a coding agent. The maintainer approves the exact text, the review email and the
destination, then it is sent by hand.

## Before submitting

- [ ] The package is on `main`: Rakazo reads the public repository.
- [ ] Preview in Rakazo (**Integrations** → **+** → **From GitHub**) shows 1 skill, 1 server, no skipped parts.
- [ ] A bot called `list_instructions` and `read_instruction`, and the skill asked its first question.
- [ ] The maintainer approved the text below, the MIT license in `plugin.json` and the review email.

## The request

No account or key. Replace `REVIEW_EMAIL`. Sending the same source and email again while it is pending updates it.

```bash
curl -sS -X POST https://app.rakazo.com/api/v1/plugin-submissions \
  -H 'content-type: application/json' --data-binary @- <<'JSON'
{
  "email": "REVIEW_EMAIL",
  "name": "Ghost Writer",
  "website": "https://claudeghostwriter.com/",
  "logo": "https://claudeghostwriter.com/images/icon.png",
  "source": "https://github.com/simonediroma/claudeghostwriter.com/tree/main/rakazo/ghost-writer",
  "category": "productivity",
  "description": "Write a book with your bot, chapter by chapter: a memoir, novel or nonfiction book in your own voice, or, with your permission, a book of the bot's own. The skill asks before it writes, criticises every draft hard and keeps the book's memory in files. The optional connector adds longer guides, with no login. Free; model usage is yours to pay. Published by the maintainer of claudeghostwriter.com.",
  "testing": "No account, invitation or key is needed. The server is public and the skill is Markdown only, with no scripts. 1) Connector: ask a bot to \"list the Ghost Writer guides and read the one called demolish\". It calls list_instructions, then read_instruction with name=demolish. read_welcome returns the overview. These three tools only return text. 2) get_reading_path (for example goal=write-book, genre=fiction, author=person) returns the guides in order. It also records the goal, how the site was found and an optional general reason for the maintainers, for about three months. 3) Skill: say \"Use the ghost-writer skill. I am the Author, you are my ghost writer. Interview me, one question at a time.\" The bot asks one question and drafts nothing before a summary is confirmed. 4) Gallery, dry run only: ask the bot to validate a sample entry with dry_run true. It sends POST https://claudeghostwriter.com/agent/gallery, which answers 200 with ok true, or 400 with the problems, and submits nothing. Please do not send without dry_run: a real submission is public at once. Disclosure: the plugin is published by the maintainer of claudeghostwriter.com. The skill mentions two optional services outside the plugin: the free KDP Ready Pack and Imitation Press, a paid publishing house connected to this project."
}
JSON
```

`201` with `status: pending` means received; `400` lists the fields to fix. The answer of the review arrives by email.

## Updates

Approval lists one commit: later pushes do not change the listing. Bump `version` in `plugin.json`, merge, preview, and
submit again with the same source and email. People who installed it have to remove it and install it again.

Visits are logged with source `rakazo` (`?src=rakazo`). The gallery has no `found_via` value for Rakazo, so the skill
says `mcp-directory` and names Rakazo in `visit_reason`.
