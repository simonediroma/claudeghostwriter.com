---
title: Publish on Amazon KDP with Claude
seoTitle: "Amazon KDP with Claude: publish your book step by step"
description: How to publish a book on Amazon KDP with Claude. A free skill prepares the paperback, cover, Kindle eBook and listing; then account, AI disclosure, pricing and review.
date: 2026-11-30
weight: 6
level: Publishing
---
You can use Claude to get a book ready for Amazon KDP: it formats the files, drafts the listing and explains the AI question. You still upload and publish the book yourself. This guide covers the whole route, from a finished manuscript to a live book page.

Kindle Direct Publishing (KDP) is Amazon's free self-publishing platform. You upload a manuscript and a cover, set a price, and your book goes on sale as a Kindle eBook, a paperback, or both.

> **The fast way:** the free [Claude KDP skill](/claude-kdp-skill/) does steps 2, 3 and 5 below and builds the full cover around your front art. Run `/ghost-writer:export-kdp`, look at the preview, get the pack, then go to step 6. The rest of this guide also shows how to do it by hand.

> **Rules change.** KDP updates its requirements, royalty rates and limits regularly. The numbers below were correct when this guide was written: always double-check them in the [KDP Help pages](https://kdp.amazon.com/help) before you publish.

## The path at a glance

| Step | Command / where | Time |
|---|---|---|
| 1. Final manuscript | `/ghost-writer:finish` | — |
| 2. eBook file | `/ghost-writer:export-epub` | 2 min |
| 3. Paperback file (optional) | `/ghost-writer:export-pdf` + KDP adaptation | 15 min |
| 4. Cover | your designer, Canva, or KDP Cover Creator | 1 hour – days |
| 5. Final checks (optional) | Kindle Previewer, epubcheck | 15 min |
| 6. KDP account and tax interview | kdp.amazon.com | 20 min |
| 7. Details, content, pricing | KDP Bookshelf | 30 min per format |
| 8. Review and go live | Amazon | up to 72 hours |

## Before you start

- **A finished, integrated book.** Run `/ghost-writer:finish` (or `/ghost-writer:manuscript-final`) so that `manuscript/[title]-final.md` exists. The exports are built from that file.
- **A last editorial pass.** `/ghost-writer:revise` on the whole book and `/ghost-writer:proofread` catch what readers would otherwise catch in reviews. For a long book, print the review PDF and use [`/ghost-writer:corrections`](/guides/skills-reference/#corrections).
- **The rights to everything inside.** Quotes, epigraphs, song lyrics and images need permission or must be in the public domain. KDP can block a book for this.

## 1. The Kindle eBook file

```
/ghost-writer:export-epub
```

This writes `manuscript/[title]-final.epub` with metadata, table of contents and one section per chapter. EPUB is the format KDP recommends for reflowable eBooks (MOBI is no longer accepted).

If something looks wrong, tell Claude what you see: it fixes `export_epub.py` and re-exports. Your chapters are never touched. Once the files are final, check them with the free tools in [step 4](#4-final-checks-on-the-files).

## 2. The paperback file (optional)

A paperback needs a PDF at the exact **trim size** of the printed book, with margins KDP accepts. The standard `/ghost-writer:export-pdf` output is A4 for beta readers, so it needs adapting first.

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

**3. Ask Claude to adapt the export.** For example:

```
Adapt export_pdf.py for an Amazon KDP paperback:
6 x 9 in trim, mirrored margins with a 0.625 in gutter and 0.75 in outside,
embed a TTF font (EB Garamond, 11pt) instead of the built-in Times,
title page and copyright page instead of the cover page,
every chapter starts on a right-hand (odd) page,
page numbers in the footer, none on blank and chapter-opening pages.
Every font must be embedded: set initialFontName on the document template
and the font of the table of contents table, so ReportLab never adds Helvetica.
Save it as manuscript/[title]-kdp-paperback.pdf.
```

**Fonts must be embedded.** KDP rejects PDFs with non-embedded fonts, and the base PDF fonts (Times, Helvetica) are not embedded. Use a free TTF font such as EB Garamond, Crimson Pro or Libre Baskerville. Watch out for ReportLab: unless told otherwise it quietly adds an unembedded Helvetica to every page, even if you never use it — that's what the last two lines of the prompt are for.

**4. Note the final page count.** You need it for the cover. A paperback must have at least 24 pages and at most 828 on white paper (776 on cream) for trim sizes up to 7 × 10 in; large square and letter sizes allow fewer (8.5 × 8.5 and 8.5 × 11 in: 590 white, 550 cream).

> **Prefer a visual tool?** You can also upload the DOCX to [Kindle Create](https://www.amazon.com/Kindle-Create/b?node=18292298011) (free, by Amazon) or a paid layout tool like Vellum or Atticus. Note that `/ghost-writer:export-docx` produces a double-spaced *submission* manuscript, not a print layout: reformat it before printing.

## 3. The cover

Covers sell books, and this is the step most worth paying a designer for. You need different files for each format.

**eBook cover** — a single front image:

- JPG (preferred), PNG or TIFF, RGB;
- ideal size **2560 × 1600 px** (height × width, ratio 1.6:1), at least 300 DPI; KDP doesn't show covers smaller
  than 500 px on the longest side;
- the title must be readable at thumbnail size.

**Paperback cover** — one PDF with back, spine and front together:

- the full size depends on trim size and page count: use the [KDP Cover Calculator](https://kdp.amazon.com/cover-calculator) to download a template;
- 0.125 in of **bleed** on every edge;
- spine text only if the book has more than 79 pages;
- leave the barcode area on the back cover empty: KDP prints the ISBN barcode there.

No designer? **KDP Cover Creator**, inside the upload flow, builds a simple cover from a template and your own image.

> **AI images.** If the cover art was made with an AI tool, you will have to declare it (see step 6).

## 4. Final checks on the files

Once the files are final, two free tools outside Ghost Writer give you extra confidence before uploading. Both are optional, and both look at the eBook. (The paperback has its own check inside KDP: the online previewer in the upload flow.)

**Kindle Previewer — see the book as readers will.** [Kindle Previewer](https://kdp.amazon.com/en_US/help/topic/G202131170) is Amazon's free desktop app for Windows and Mac. Open `manuscript/[title]-final.epub` and page through it as a Kindle, a tablet and a phone, changing font size and switching to dark mode. It converts the file the same way KDP does, so what you see is what readers get. Check:

- the table of contents opens and every link jumps to the right chapter;
- headings, italics, scene breaks and block quotes look right;
- no stray Markdown symbols (`#`, `*`, `>`) in the text;
- nothing odd in dark mode (text or images that disappear).

**epubcheck — validate the EPUB against the standard.** [epubcheck](https://github.com/w3c/epubcheck) is the official EPUB validator, maintained by the W3C. It doesn't show the book: it checks the file's structure, metadata, table of contents, internal links and HTML, and reports errors that can make KDP, Apple Books or Kobo reject it. It needs Java. Download the latest release from GitHub, unzip it, then run:

```bash
java -jar epubcheck.jar "manuscript/[title]-final.epub"
```

`No errors or warnings detected` means you're done. If it lists errors, paste them to Claude: it fixes `export_epub.py` and re-exports. Then run epubcheck again.

## 5. KDP account

1. Sign in at [kdp.amazon.com](https://kdp.amazon.com) with an Amazon account (or create one).
2. Fill in **Account → Getting paid**: bank account for royalties.
3. Complete the **tax interview**. Non-US authors can claim the treaty benefit with their national tax ID to reduce US withholding.

You can create books before finishing the account, but you can't publish until it's complete.

## 6. Create the book: details, content, pricing

In the **Bookshelf**, click **+ Create** → **Kindle eBook** (or **Paperback**). Each format has three tabs. Once one format is published, create the other from the same page ("+ Create paperback") so they share details and link together on Amazon.

### Details

Most fields come straight from your project — ask Claude to draft them from `book.config.json`, `outline.md` and the manuscript:

```
Draft my Amazon KDP details: subtitle, a 150–250 word book description
for the Amazon page (hook, stakes, who it's for — no spoilers),
7 keyword phrases readers would actually type, and 3 suggested categories.
```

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

With Ghost Writer, it depends on how you worked. If Claude drafted the chapters with `/ghost-writer:write`, the text is AI-generated under KDP's definition, even after demolition, integration and your rewrites: answer **yes** and describe it honestly. If you wrote the chapters and used the plugin only for interviews, demolition and revision, it is AI-assisted. The disclosure isn't shown to readers, but answering wrongly can get the book removed.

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
| eBook | 70% | price between $2.99 and $12.99 on Amazon.com, minus a delivery fee ($0.15 per MB in the US) |
| eBook | 35% | any other price |
| Paperback | 60% / 50% of list price, minus printing cost | 60% from $9.99, 50% below |

KDP shows the printing cost and your royalty for each marketplace as you type the price.

## 7. Proof, publish, go live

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
| "Fonts not embedded" | Use a TTF font registered in `export_pdf.py`, not the built-in Times, and set `initialFontName` so ReportLab doesn't add Helvetica |
| "Text outside the margins" / "content in the gutter" | Increase the inside margin for your page count (see the table above) and re-export |
| Cover doesn't match the book | The page count changed: download a new template from the Cover Calculator |
| Table of contents doesn't work in the eBook | Re-run `/ghost-writer:export-epub` and check in Kindle Previewer |
| epubcheck reports errors | Paste them to Claude: it fixes `export_epub.py` and re-exports |
| Book "in review" for more than 72 hours | Usually rights or content checks: reply quickly to any KDP email |
| Book blocked for "rights" | Prove you own the content, or remove quotes and images you don't have permission for |
| Royalty only 35% | Price is outside $2.99–$12.99, or the marketplace isn't eligible for 70% |
