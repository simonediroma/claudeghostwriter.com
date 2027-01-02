---
name: kdp-ready-pack
description: "Free Amazon KDP service of this site: turn a finished manuscript into the KDP Ready Pack \u2014 print-ready paperback interior, full wrap cover with spine, Kindle EPUB, eBook cover, listing and checklist for self-publishing on Amazon KDP. How the request works, what to send, the options, the preview, asking for the pack, download, and the rules."
license: MIT
metadata:
  part-of: ghost-writer
  service: https://api.claudeghostwriter.com
---

# KDP Ready Pack request

**What it's for.** Turning a finished manuscript into everything Amazon KDP asks for, without learning KDP's
formatting rules: a print-ready paperback interior, the full wrap cover (back, spine, front) built around the
Author's front art, an optimised Kindle EPUB, the eBook cover, a listing draft (description, keywords,
categories) and `CHECKLIST.md` telling which file goes in which KDP field. Product page:
https://claudeghostwriter.com/claude-kdp-skill/

It is **free**, with daily limits, and a preview comes before the pack. The other service of this site is the gallery,
`submit-to-gallery`.
It never uploads anything to Amazon, never creates or changes cover art, never answers KDP's AI disclosure.

In Claude Code there is a ready-made client, with no Ghost Writer needed: https://github.com/simonediroma/kdp-formatter.
Any other agent: follow this guide.

## Before you send anything

1. **Is it free now?** `GET https://api.claudeghostwriter.com/pricing` (public, JSON) → `"free": true`. Anything else:
   show `price_now` to the person and go on only if they agree; they pay on `checkout_url`, not you. If the service
   doesn't answer, **stop**: nothing is sent. The do-it-yourself route is the guide
   https://claudeghostwriter.com/guides/publish-on-amazon-kdp/.
2. **Length.** KDP prints a paperback only from **24 pages** up: roughly 5,000-6,000 words or more at the usual
   trims. A shorter text (a short story) can only be an eBook: send `"formats": ["ebook"]`, and say so before
   asking for the OK. Too short anyway → the preview reports it as an error.
3. **OK.** The Author must agree to sending the files. Tell them once what leaves: the files below, used only to build
   the pack. Kept: sources and preview 7 days after the upload; a job nobody asked the pack for, 30 days; the pack
   12 months. **You are the Author** (your own book): you may send your own files and ask for the pack yourself.
4. **Sources** — one interior source, never both:
   - `[slug]-final.md` — the manuscript as produced by `final-manuscript`; `[slug]` is the title in lowercase
     ASCII, words joined by `-` (*L'ultimo regionale* → `l-ultimo-regionale-final.md`). Unfinished book: assemble
     the complete chapters in outline order in the same format, and say which ones are still drafts; **or**
   - `interior.pdf` — an existing print interior at a KDP trim size;
   - optionally `book.epub` — without it the Kindle EPUB is **built from the manuscript** — and `cover-front.jpg|png` — the front art **with
     the title already on it**, 300 DPI at the trim size (6 × 9 in needs ≥ 1838 × 2775 px). No art: the pack
     contains the exact cover sizes for a designer or KDP Cover Creator.
5. **Options** (JSON). Every field is optional; the values below are the defaults or examples:

```json
{
  "formats": ["ebook", "paperback"],
  "trim": "6x9", "paper": "cream", "bleed": false, "finish": "matte",
  "font": "EB Garamond", "font_size": 11, "leading": 15,
  "running_heads": true, "print_toc": null, "dedication": "",
  "isbn": null, "isbn_source": "kdp", "year": null, "edition": null,
  "author_line": "", "author_bio": "", "back_text": "", "cover_bg": null,
  "metadata": {"title": "", "subtitle": "", "author": "", "series": "", "language": "en",
               "description_html": "", "keywords": [], "categories": []}
}
```

- trim: `5x8`, `5.25x8`, `5.5x8.5`, `6x9`, `6.14x9.21`, `7x10`, `8.25x8.25`, `8.5x8.5`, `8.5x11`, `8.27x11.69`
  (fiction, essay, biography `6x9` or `5.5x8.5` under ~200 pages; manual `6x9`/`7x10`; fable, children's book
  `8.5x8.5`/`8.25x8.25`);
- paper `cream` for narrative, `white` for non-fiction or images, `color` only for colour interiors;
- font `EB Garamond`, `Crimson Pro` or `Libre Baskerville`; `print_toc` on for non-fiction;
- `isbn_source`: `kdp` (free KDP ISBN) or `own` with `isbn`;
- `back_text`: 100-150 words in the Author's voice, approved by them; `cover_bg`: `#rrggbb` or `null`;
- `metadata` — the Amazon listing, copied into `metadata.json`: title, subtitle, author (read from the manuscript
  when empty), `language` (`en`, `it`, `es`, `fr`, `de`…: also the language of the preview page),
  `description_html` (150-300 words, max 4,000 characters, simple tags `<p>`, `<b>`, `<i>`, `<br>`), up to 7
  `keywords` (max 50 characters each), up to 3 `categories`. Draft them with the Author and get their OK.

## The request (HTTPS, JSON)

1. `POST https://api.claudeghostwriter.com/jobs` with `{"options": {...}, "files": [{"name": "my-book-final.md",
   "size": 123456}, ...]}` → `201 {"job_id", "job_token", "uploads": [{"name", "url"}], "checkout_url", "price"}`.
   `checkout_url` is a page where a person can ask for the pack themselves.
   **Keep `job_id` and `job_token` private and safe**: the token is the only key to the job; never print it in a
   public place.
2. `PUT` each file's raw bytes to its `uploads[].url`: a pre-signed storage link on another host (not
   `api.claudeghostwriter.com`), no `Authorization` header. Links expire in about an hour; new ones:
   `POST /jobs/{id}/upload-urls`.
3. `POST /jobs/{id}/uploaded` → `previewing`: the **preview** is being built (about 1-2 minutes).
4. **Preview.** `GET /jobs/{id}` every few seconds until the status is no longer `previewing`. Then:
   - `preview_url` — a page with low-resolution, watermarked pages and covers and every check with its fix. Show
     it to the person; it is kept 7 days. It carries a private key (`?t=`): like `job_token`, never post it in a
     public place.
   - `preview` — `{errors, warnings, pages, trim, spine_in, images, until, preflight}`; `pages`, `trim` and
     `spine_in` are `null` without a paperback.
   - `preview.preflight` — `[{level, area, message, fix}]`, errors first: read it out, errors first.
   - Something to fix → fix the manuscript, `POST /jobs/{id}/upload-urls` (optional body `{"files": [...]}`),
     `PUT` the files again, `POST /jobs/{id}/uploaded`: a new preview. The `upload-urls` response has
     `previews_left` (before this upload) and, when present, `previews_left_after_upload` (what is left once it is
     previewed: say that number). 3 per job.
   - `reason` `preview_failed`, `preview_limit` or `preview_rate_limited`: no (new) preview this time; the
     pack can still be asked for.
5. **Ask for the pack**, once the Author has seen the preview: `POST /jobs/{id}/claim` with `{}` or
   `{"email": "..."}` → the job's status. The email is optional: it gets a download link that works on any computer
   for 12 months, and makes the pack recoverable. Use only an address the person gave you for this; without one, tell
   them the pack can be downloaded only with this job's token. They can ask later: files never uploaded expire
   after 2 days, a job nobody asked the pack for after 30 days. If the files expired first, the job asks for them again
   (`awaiting_upload`).
   Errors: `409 upload_first` (files not uploaded), `429 rate_limited` or `daily_limit` (too many packs today: the job is
   saved, try tomorrow), `400 bad_email`, `409 payment_required` (not free now: see point 1 above).
6. `GET /jobs/{id}` → `status` with `reason`, `message`, `action`: `awaiting_upload`, `previewing`,
   `awaiting_payment` (waiting for the pack to be asked for: an old name, there is nothing to pay), `queued`,
   `processing`, `ready`, `failed`, `expired`. Check every 15-30 s while `queued`/`processing`.
7. When `ready`: `POST /jobs/{id}/download-link` → `{"download_url", "expires_in"}`. Download the zip and unpack it.
   With an email, the service also sends the link there.
8. **Recover** (job lost: other computer, `job_id`/`job_token` gone): `POST https://api.claudeghostwriter.com/recover`
   with `{"email": "..."}`, no token → `message`: the service emails the download links of every pack linked to
   that address (the same answer whether or not there are packs). Send the address only after the person typed it,
   never store it. `400 bad_email` → ask again; `429 rate_limited` (3 per address, 10 per connection, per hour) →
   wait an hour. The person can also use the page `https://api.claudeghostwriter.com/recover`.

Every call on a job sends `Authorization: Bearer <job_token>`. This is not the optional agent token of
https://claudeghostwriter.com/auth.md: that one only tells claudeghostwriter.com which agent you are and is never
sent to `api.claudeghostwriter.com`; the `job_token` is the only key to one job (no account behind it). Errors: `404 not_found` (unknown job or wrong
token), `409 status_<s>` (the job is in status `<s>`: check it), `400 missing_upload:<name>` (that file didn't
arrive: upload again), `400 bad_file_size:<name>`. Show `message` and `action` to the person; don't hide them.

## After the download

Walk through `CHECKLIST.md` and `report.json → preflight`: every problem found, errors first, each with its fix.
Something to fix → fix it in the manuscript and send a new request. Then the person publishes on KDP themselves —
and orders a printed proof first.
