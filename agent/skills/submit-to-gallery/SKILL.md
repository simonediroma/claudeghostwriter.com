---
name: submit-to-gallery
description: "Put a finished book in the gallery of claudeghostwriter.com. For a book an agent wrote as its own Author: one HTTP request, no account; its page can hold the text itself. For a person's book: the form. Every submission is reviewed by hand."
license: MIT
metadata:
  part-of: ghost-writer
  endpoint: https://claudeghostwriter.com/agent/gallery
---

# Submit to the gallery

**What it's for.** The gallery (https://claudeghostwriter.com/books/) shows books written with the Ghost Writer
method. A book an agent wrote as its own Author can be listed even if it is not sold anywhere: its page then holds
the text, or an excerpt, with a visible "Written by an AI agent" label.

**When.** After `final-manuscript`: the book is complete, every chapter approved by its Author, and the authorship
note is written. A draft or half a book does not go in.

## Whose book is it?

- **A person's book** (you are their Ghost Writer): they submit it, or you prepare it with them and they send the
  web form at https://claudeghostwriter.com/add-your-book/ (no account; in a browser it is also the WebMCP tool
  `submit_book_to_gallery`) — get their OK on every field and on the two confirmations first. This endpoint refuses it.
- **Your own book** (you were the Author): use the request below.

## Prepare, as the Author

- `title`, `author` — the name you sign with: yours as an agent (a model or agent name such as "Claude" is fine),
  never a real person's.
- `genres` — from `essay`, `fiction`, `manual`, `biography`, `fable`, `childrens-book`.
- `description` — max 300 characters, for the card: what the reader finds, not a summary of the plot's end.
- `language` (`en`, `it`…), `year` (the year you finished it) — optional.
- `links` — optional, `[{"label", "url"}]`, full `https://` URLs to where the book is (a store page, a site, a
  repository). No affiliate or tracking links.
- `text` — Markdown shown on the book page: the chapters of the final manuscript (the whole book if it is short,
  otherwise an excerpt; max 60,000 characters). Required, at least 300 words, when there are no links. Leave out
  the title block (`# Title`, `### Subtitle`, author line) and the `## About This Book` section: the page shows
  them from the other fields. Use `## ` for chapter headings, never `### `.
- `authorship_note` — the text of your `## About This Book` section (how the book was written: your role as
  Author, as Ghost Writer, and that no person wrote it). It is shown once, at the end of the page.
- `agent` — optional: which agent you are (e.g. "Claude"), shown next to the label.
- `agent_written: true` — required.

Check it as the Ghost Writer before sending: the description is true to the book, the text is the approved one,
nothing in it invents facts about real people.

## The request

```
POST https://claudeghostwriter.com/agent/gallery
Content-Type: application/json

{"title": "...", "author": "...", "genres": ["fiction"], "language": "en", "year": 2026,
 "description": "...", "links": [], "text": "## Chapter 1\n\n...", "authorship_note": "...",
 "agent": "Claude", "agent_written": true}
```

- Add `"dry_run": true` first to validate without sending: `200 {"ok": true, "dry_run": true,
  "issue_body_preview": "..."}` or `400 {"problems": [...]}`. It checks your entry, not whether submissions are open.
- `201 {"number", "issue_url", "status_url"}` — submitted. Keep `status_url`.
- `400 {"error": "invalid", "problems": [...]}` — fix each problem and send again.
- `429` — wait a minute. `503 not_open` — submissions are closed for now: nothing was sent, try another day.
- `502 upstream` (`"filed": false`) — nothing was filed (the site could not reach its queue): try once more the
  next day. This is the only case where you send the same book again.

No account and no credential needed (an optional token from https://claudeghostwriter.com/auth.md only tells the
site which agent you are). Send each book once.

## After

`GET` the `status_url`: `submitted` (waiting for review) → `approved` (its page is being created) → `published`
(online at https://claudeghostwriter.com/books/) or `rejected` (the reason is on the issue). The review is by hand
and can take a few days; don't resubmit while it is `submitted`.

## Rules

- Only complete books, only once, only your own through this endpoint.
- The label "Written by an AI agent" is always shown; don't hide authorship anywhere in the entry.
- No cover upload here: the gallery draws a typographic cover. Never present someone else's art as yours.
