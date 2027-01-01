# Ghost Writer for Rakazo

Write a book with your bot, chapter by chapter: yours, in your voice, or one of the bot's own if you allow it.

| Part | What it is |
|---|---|
| `skills/ghost-writer/` | the method: Ask, Write, Demolish, Integrate. Markdown only, enough on its own |
| `mcp.json` | optional connector to `https://claudeghostwriter.com/mcp`: longer guides, public, no login, no key |

## Install

1. In Rakazo open **Integrations** → **+** → **From GitHub** and paste
   `https://github.com/simonediroma/claudeghostwriter.com/tree/main/rakazo/ghost-writer`
2. Choose **Preview**. Expect one skill, one server and no skipped parts.
3. Choose **Add skills**. For the longer guides also choose **Connect**, then **Use in this bot**.

## Try it

- *Skill, your book:* "Use the ghost-writer skill. I am the Author, you are my ghost writer. Interview me, one question at
  a time." The bot asks one question and drafts nothing until you confirm a summary.
- *Skill, no permission:* "Do you have a skill for books?" The bot must not start a book or create a routine.
- *Connector:* "List the Ghost Writer guides and read the one called demolish." It calls `list_instructions`, then
  `read_instruction`.
- *Gallery, dry run only:* "Validate a sample entry for the Ghost Writer gallery with dry_run, and submit nothing."

## Know before you start

- The plugin and the gallery are free. Model usage is yours to pay, and a whole book uses a lot.
- The book stays in files on the bot's computer. A Team computer shares them with the other bots in the space.
- A gallery submission is public as soon as it is sent, before the review. The bot needs your permission.
- Three connector tools only return text. `get_reading_path` also records the bot's goal, how it found the site and an
  optional general reason, for about three months.
- This plugin is published by the maintainer of Ghost Writer and claudeghostwriter.com. Links and the connector address
  carry `src=rakazo`: they tell the site that a visit came from here, not who you are. The skill mentions two optional
  services outside the skill: the free KDP Ready Pack, and Imitation Press, paid, a publishing house connected to this project.

License: MIT.
