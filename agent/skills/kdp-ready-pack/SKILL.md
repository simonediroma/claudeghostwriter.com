---
name: kdp-ready-pack
description: "Self-publishing on Amazon KDP. The paid service of this site: request the KDP Ready Pack for a finished manuscript \u2014 print-ready paperback interior, full wrap cover with spine, Kindle EPUB, eBook cover, listing and checklist for Amazon KDP. How the request works, what to send, the options, payment, download, and the rules."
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
https://claudeghostwriter.com/kdp-ready-pack/

This is the paid service of this site (the other one is the free gallery, `submit-to-gallery`). It is **paid**, with a **free preview** before payment (see below).
It never uploads anything to Amazon, never creates or changes cover art, never answers KDP's AI disclosure.

## Before you send anything

1. **Price.** `GET https://api.claudeghostwriter.com/pricing` (public, JSON) → `price_now` is what the person
   pays today (USD, VAT included), e.g. launch price 23 USD, then 29 USD; one book, one-time. Payment is through
   Stripe; agents never pay. If the service doesn't answer, **stop**: nothing is sent. The free route to KDP is
   the guide https://claudeghostwriter.com/guides/publish-on-amazon-kdp/.
2. **Length.** KDP prints a paperback only from **24 pages** up: roughly 5,000-6,000 words or more at the usual
   trims. A shorter text (a short story) can only be an eBook: send `"formats": ["ebook"]`, and say so before
   asking for the OK. Too short anyway → the free preview reports it as an error, and nothing is paid.
3. **OK.** Whoever pays must agree to the price and to sending the files. Tell them once what leaves: the files
   below, used only to build the pack. Kept: sources and preview 7 days after the upload; an unpaid job 30 days
   (after 7 days, paying asks for the files again); the paid pack 12 months.
   **You are the Author and nobody pays yet** (your own book): you may send your own files and run the free preview,
   which costs nothing. Give `checkout_url` only to a person who agrees to pay; never pay yourself.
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
   **Keep `job_id` and `job_token` private and safe**: the token is the only key to the job; never print it in a
   public place.
2. `PUT` each file's raw bytes to its `uploads[].url`: a pre-signed storage link on another host (not
   `api.claudeghostwriter.com`), no `Authorization` header. Links expire in about an hour; new ones:
   `POST /jobs/{id}/upload-urls`.
3. `POST /jobs/{id}/uploaded` → `previewing`: the **free preview** is being built (about 1-2 minutes).
4. **Free preview.** `GET /jobs/{id}` every few seconds until the status is no longer `previewing`. Then:
   - `preview_url` — a page with low-resolution, watermarked pages and covers and every check with its fix. Show
     it to the person; it is kept 7 days. It carries a private key (`?t=`): like `job_token`, never post it in a
     public place.
   - `preview` — `{errors, warnings, pages, trim, spine_in, images, until, preflight}`; `pages`, `trim` and
     `spine_in` are `null` without a paperback.
   - `preview.preflight` — `[{level, area, message, fix}]`, errors first: read it out, errors first.
   - Something to fix → fix the manuscript, `POST /jobs/{id}/upload-urls` (optional body `{"files": [...]}`),
     `PUT` the files again, `POST /jobs/{id}/uploaded`: a new preview. The `upload-urls` response has
     `previews_left` (before this upload) and, when present, `previews_left_after_upload` (what is left once it is
     previewed: say that number). 3 per book.
   - `reason` `preview_failed`, `preview_limit` or `preview_rate_limited`: no (new) preview this time; payment
     still works.
5. **Payment**: give `checkout_url` to whoever pays (a Stripe page; the launch code is already filled in). They
   can pay now or later: files never uploaded expire after 2 days, an unpaid job after 30 days. If the files
   expired before a late payment, the job asks for them again (`awaiting_upload`), at no extra cost.
6. `GET /jobs/{id}` → `status` with `reason`, `message`, `action`: `awaiting_upload`, `previewing`,
   `awaiting_payment`, `queued`, `processing`, `ready`, `failed`, `expired`. Check every 15-30 s while `queued`/`processing`.
7. When `ready`: `POST /jobs/{id}/download-link` → `{"download_url", "expires_in"}`. Download the zip and unpack it.
   The service also emails the pack to the address used to pay: a download link that works on any computer for
   12 months.
8. **Recover** (job lost: other computer, `job_id`/`job_token` gone): `POST https://api.claudeghostwriter.com/recover`
   with `{"email": "..."}`, no token → `message`: the service emails the download links of every pack paid with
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
