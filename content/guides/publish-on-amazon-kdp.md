---
title: Publish on Amazon KDP
description: Take your finished Ghost Writer manuscript to Amazon Kindle Direct Publishing — Kindle eBook and paperback, files, cover, metadata, AI disclosure and pricing.
date: 2026-11-30
weight: 6
level: Publishing
---
Kindle Direct Publishing (KDP) is Amazon's free self-publishing platform. You upload a manuscript and a cover, set a price, and your book goes on sale on Amazon worldwide as a Kindle eBook, a paperback, or both. This guide takes you from the files Ghost Writer produces to a live book page.

Most of the work is done by one command, `/ghost-writer:kdp`: it checks the eBook, lays out the print-ready paperback, builds the cover files, drafts the listing and runs a preflight before you upload. It picks up where you left off. Nothing is uploaded for you: you publish on kdp.amazon.com.

> **Rules change.** KDP updates its requirements, royalty rates and limits regularly. The numbers below were correct when this guide was written: always double-check them in the [KDP Help pages](https://kdp.amazon.com/help) before you publish.

## The path at a glance

| Step | Command / where | Time |
|---|---|---|
| 1. Final manuscript | `/ghost-writer:finish` | — |
| 2. eBook file | `/ghost-writer:kdp ebook` | 5 min |
| 3. Paperback file (optional) | `/ghost-writer:kdp paperback` | 15 min |
| 4. Cover | your art + `/ghost-writer:kdp cover` | 1 hour – days |
| 5. Listing | `/ghost-writer:kdp listing` | 20 min |
| 6. Preflight and checklist | `/ghost-writer:kdp check` | 2 min |
| 7. KDP account and tax interview | kdp.amazon.com | 20 min |
| 8. Upload, proof, publish | KDP Bookshelf | 30 min per format + up to 72 hours |

Install the Python packages once:

```bash
pip install reportlab pypdf pillow fonttools pymupdf
```

## Before you start

- **A finished, integrated book.** Run `/ghost-writer:finish` (or `/ghost-writer:manuscript-final`) so that `manuscript/[title]-final.md` exists. The exports are built from that file.
- **A last editorial pass.** `/ghost-writer:revise` on the whole book and `/ghost-writer:proofread` catch what readers would otherwise catch in reviews. For a long book, print the review PDF and use [`/ghost-writer:corrections`](/guides/skills-reference/#corrections).
- **The rights to everything inside.** Quotes, epigraphs, song lyrics and images need permission or must be in the public domain. KDP can block a book for this.

## 1. The Kindle eBook file

```
/ghost-writer:kdp ebook
```

This exports `manuscript/[title]-final.epub` (via `/ghost-writer:export-epub`) and checks it for KDP: table of contents, working links, language, leftover Markdown symbols. EPUB is the format KDP recommends for reflowable eBooks (MOBI is no longer accepted).

If something is wrong, tell Claude what you see: it fixes `export_epub.py` and re-exports. Your chapters are never touched. Once the files are final, you can run two extra checks with free tools (see [Extra checks](#extra-checks-on-the-final-files)).

## 2. The paperback file (optional)

A paperback needs a PDF at the exact **trim size** of the printed book, with margins KDP accepts. The standard `/ghost-writer:export-pdf` output is A4 for beta readers: for print, use `/ghost-writer:kdp paperback` instead.

**1. Pick a trim size.** The most common for novels and non-fiction is **6 × 9 in** (15.24 × 22.86 cm); **5.5 × 8.5 in** and **5 × 8 in** suit shorter or more literary books.

**2. Know your margins.** The inside margin (the *gutter*, near the spine) grows with the page count:

| Pages | Inside margin | Outside margins (no bleed) |
|---|---|---|
| 24–150 | 0.375 in | at least 0.25 in |
| 151–300 | 0.5 in | at least 0.25 in |
| 301–500 | 0.625 in | at least 0.25 in |
| 501–700 | 0.75 in | at least 0.25 in |
| 701–828 | 0.875 in | at least 0.25 in |

These are minimums: a comfortable book uses about 0.75 in on the outside, top and bottom.

**3. Lay it out.**

```
/ghost-writer:kdp paperback
```

The plugin asks for trim size, paper, ISBN, dedication and font, shows you four sample pages, and once you approve renders `manuscript/[title]-kdp-paperback.pdf`:

- **embedded fonts** (EB Garamond by default): KDP rejects PDFs with non-embedded fonts;
- **mirrored margins**, with the gutter picked from the table above. The layout runs twice, because a wider gutter can add pages;
- half title, title page, copyright page, optional dedication and table of contents;
- every chapter on a right-hand page, page numbers and running heads, none on blank pages.

The page count is saved: you need it for the cover. A paperback must have at least 24 pages.

> **Prefer a visual tool?** You can also upload the DOCX to [Kindle Create](https://www.amazon.com/Kindle-Create/b?node=18292298011) (free, by Amazon) or a paid layout tool like Vellum or Atticus. Note that `/ghost-writer:export-docx` produces a double-spaced *submission* manuscript, not a print layout: reformat it before printing.

## 3. The cover

Covers sell books, and this is the step most worth paying a designer for. You need different files for each format.

**eBook cover** — a single front image:

- JPG or TIFF, RGB;
- ideal size **2560 × 1600 px** (height × width, ratio 1.6:1);
- the title must be readable at thumbnail size.

**Paperback cover** — one PDF with back, spine and front together:

- the full size depends on trim size and page count: use the [KDP Cover Calculator](https://kdp.amazon.com/cover-calculator) to download a template;
- 0.125 in of **bleed** on every edge;
- spine text only if the book has more than 79 pages;
- leave the barcode area on the back cover empty: KDP prints the ISBN barcode there.

**Let the plugin do the maths.** Run `/ghost-writer:kdp cover`: it writes `kdp/cover-specs.md` with the exact sizes for your page count and paper, ready to send to a designer. If you already have the **front art with the title on it**, it also builds `kdp/cover-ebook.jpg` and the full wrap `kdp/cover-paperback.pdf` (back text, spine, barcode area left empty) and shows you a preview. It never generates art or writes over yours.

No designer? **KDP Cover Creator**, inside the upload flow, builds a simple cover from a template and your own image.

> **AI images.** If the cover art was made with an AI tool, you will have to declare it (see step 5).

## 4. KDP account

1. Sign in at [kdp.amazon.com](https://kdp.amazon.com) with an Amazon account (or create one).
2. Fill in **Account → Getting paid**: bank account for royalties.
3. Complete the **tax interview**. Non-US authors can claim the treaty benefit with their national tax ID to reduce US withholding.

You can create books before finishing the account, but you can't publish until it's complete.

## 5. Create the book: details, content, pricing

In the **Bookshelf**, click **+ Create** → **Kindle eBook** (or **Paperback**). Each format has three tabs. Once one format is published, create the other from the same page ("+ Create paperback") so they share details and link together on Amazon.

### Details

Most fields come straight from your project. `/ghost-writer:kdp listing` drafts them in `kdp/listing.md`, one field at a time for you to approve: description, 7 keyword phrases, 3 categories, the AI disclosure and the price with estimated royalties.

| Field | Tips |
|---|---|
| Language, title, subtitle | Title and subtitle are hard to change after publishing: decide now |
| Series | Only if the book really belongs to one |
| Author | Exactly as it should appear on the cover |
| Description | Up to 4,000 characters. Basic formatting (bold, italics, lists) is supported |
| Publishing rights | "I own the copyright" for your own work |
| Keywords | Up to 7 phrases. Use reader phrases ("cosy mystery set in Venice"), not words already in the title |
| Categories | Up to 3, chosen from Amazon's browse categories |
| Age and grade | Only for children's and YA books |

### The AI content question

KDP asks whether your book contains **AI-generated** content, and the answer is required:

- **AI-generated** — the text, images or translations were *created* by an AI tool, even if you edited them heavily afterwards. **Disclose it.**
- **AI-assisted** — you wrote the content yourself and used AI to brainstorm, edit, check or improve it. No disclosure needed.

With Ghost Writer, it depends on how you worked. If Claude drafted the chapters with `/ghost-writer:write`, the text is AI-generated under KDP's definition, even after demolition, integration and your rewrites: answer **yes** and describe it honestly. If you wrote the chapters and used the plugin only for interviews, demolition and revision, it is AI-assisted. The disclosure isn't shown to readers, but answering wrongly can get the book removed. `/ghost-writer:kdp listing` looks at your project history and recommends an answer, but the decision is yours.

### Content

- **Manuscript:** upload the EPUB (eBook) or the trim-size PDF (paperback).
- **Cover:** upload your JPG/PDF, or open Cover Creator.
- **ISBN** (paperback only): take the **free KDP ISBN**, or use your own. The free one lists "Independently published" as the imprint and can be used only on KDP. eBooks don't need an ISBN: Amazon assigns an ASIN.
- **DRM** (eBook): optional, and it can't be changed later.
- **Print options** (paperback): paper (cream suits fiction, white suits non-fiction), trim size, bleed, cover finish (matte or glossy).
- **Previewer:** KDP's online previewer checks the file. **Fix every flagged issue**: margins, low-resolution images, text in the trim area.

### Pricing

**KDP Select** (eBook only, optional): 90 days of exclusivity on Amazon in exchange for Kindle Unlimited (you're paid per page read) and promotion tools. You can't sell the eBook elsewhere — including your own website — while enrolled. Renewal is automatic: untick it if you don't want it.

**Royalties** (check the current rates on KDP):

| Format | Royalty | Conditions |
|---|---|---|
| eBook | 70% | price between $2.99 and $9.99, minus a small delivery fee per MB |
| eBook | 35% | any other price |
| Paperback | 60% / 50% of list price, minus printing cost | 50% below about $9.99 |

KDP shows the printing cost and your royalty for each marketplace as you type the price.

### Preflight

Before uploading, run:

```
/ghost-writer:kdp check
```

It checks page size, embedded fonts, margins, image resolution, the cover size against the current page count, and the listing limits. When everything passes it writes `kdp/checklist.md`: what to upload, and in which field.

### Extra checks on the final files

Once the preflight passes and the files are final, two free tools outside Ghost Writer give you extra confidence. Both are optional, and both only look at the eBook.

**Kindle Previewer — see the book as readers will**

[Kindle Previewer](https://kdp.amazon.com/en_US/help/topic/G202131170) is Amazon's free desktop app for Windows and Mac. Open `manuscript/[title]-final.epub` and page through it as a Kindle, a tablet and a phone, changing font size and switching to dark mode. It converts the file the same way KDP does, so what you see is what readers get. Check:

- the table of contents opens and every link jumps to the right chapter;
- headings, italics, scene breaks and block quotes look right;
- nothing odd in dark mode (text or images that disappear).

**epubcheck — validate the EPUB against the standard**

[epubcheck](https://github.com/w3c/epubcheck) is the official EPUB validator, maintained by the W3C. It doesn't show the book: it checks the file's structure, metadata, table of contents, internal links and HTML, and reports errors that can make KDP, Apple Books or Kobo reject it. It needs Java. Download the latest release from GitHub, unzip it, then run:

```bash
java -jar epubcheck.jar "manuscript/[title]-final.epub"
```

`No errors or warnings detected` means you're done. If it lists errors, paste them to Claude: it fixes `export_epub.py` and re-exports, then run `/ghost-writer:kdp check` and epubcheck again.

> The paperback has its own check inside KDP: the online previewer in the upload flow (see [Content](#content)).

## 6. Proof, publish, go live

- **Paperback:** order a **proof copy** ("Request printed proofs") before publishing. Read it on paper: it's the only way to see margins, font size and the cover colours for real.
- Click **Publish**. Review takes **up to 72 hours**; you'll get an email when the book is live. Paperbacks can take longer to show in every marketplace.
- KDP limits new titles to a few per day per account: plan launches of several books in advance.

## After publishing

- **Link the formats.** eBook and paperback usually merge on the same page within a few days; if not, ask KDP support.
- **Author Central.** Claim your author page at [author.amazon.com](https://author.amazon.com): bio, photo, all your books in one place.
- **A+ Content.** Extra images and comparison tables on the book page, from the **Marketing** tab.
- **Updating the book.** Fix the manuscript, re-export, re-upload the file on the Content tab. Your reviews and rankings stay.
- **Share it.** Add the Amazon link to your [book website](/guides/build-your-book-website/) and [submit the book to the gallery](/guides/add-your-book-to-the-gallery/). If you made a [podcast](/guides/build-your-podcast/), point listeners to the book in every episode.

## Common problems

| Problem | Fix |
|---|---|
| "Fonts not embedded" | Re-run `/ghost-writer:kdp paperback`, then `/ghost-writer:kdp check` |
| "Text outside the margins" / "content in the gutter" | Increase the inside margin for your page count (see the table above) and re-export |
| Cover doesn't match the book | The page count changed: re-run `/ghost-writer:kdp cover` |
| Table of contents doesn't work in the eBook | Re-run `/ghost-writer:kdp ebook`, then check in Kindle Previewer |
| epubcheck reports errors | Paste them to Claude: it fixes `export_epub.py` and re-exports |
| Book "in review" for more than 72 hours | Usually rights or content checks: reply quickly to any KDP email |
| Book blocked for "rights" | Prove you own the content, or remove quotes and images you don't have permission for |
| Royalty only 35% | Price is outside $2.99–$9.99, or the marketplace isn't eligible for 70% |
