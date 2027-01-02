---
title: Claude KDP Skill
type: kdp
layout: single
url: /claude-kdp-skill/
aliases: [/kdp-ready-pack/]
seoTitle: "Claude KDP skill: free Amazon KDP files from your book"
description: "A free Claude skill for Amazon KDP. Run one command and get a print-ready paperback interior, full wrap cover, Kindle EPUB, listing and upload checklist."
command: /ghost-writer:export-kdp
faq:
  - q: Is the Claude KDP skill free?
    a: Yes. The skill is free and open source, inside the Ghost Writer plugin or on its own, and building the KDP Ready Pack is free too, with daily limits. There is no card and no account. You need a Claude plan that runs plugins.
  - q: Is it an official Anthropic or Amazon skill?
    a: No. It is made by the author of Ghost Writer and is not affiliated with Anthropic or Amazon.
  - q: Can I use it with a book I didn't write with Ghost Writer?
    a: Yes. Install [KDP Formatter](https://github.com/simonediroma/kdp-formatter) alone: it works from Word, Markdown, PDF or EPUB. It is made for running text. For a book with images or tables, use your own print PDF and EPUB.
  - q: Which formats and trim sizes does it support?
    a: Kindle eBook and paperback, in the standard KDP trim sizes, on white, cream or colour paper.
  - q: Does Claude upload the book to Amazon KDP?
    a: No. You publish it yourself on KDP, following the checklist. Order a printed proof first.
  - q: Does it make the book cover?
    a: It builds the full paperback cover, with the back and the spine, around your own front art. It doesn't create or change the art.
  - q: Do I have to leave my email?
    a: No. An email is optional. It gets you a download link that works on any computer for 12 months, and lets you recover the pack if you lose your project. We send no newsletters.
  - q: How long do you keep my files?
    a: Your uploaded files and the preview for 7 days, the finished pack for 12 months. Details in the [privacy policy](/privacy/).
  - q: What if my book changes later?
    a: The pack is built from the files you sent. For a new version, run the command again.
  - q: What if something goes wrong?
    a: Problems in your files show up in the preview and in the checklist, each with how to fix it. If the pack can't be built because of us, write to [support@claudeghostwriter.com](mailto:support@claudeghostwriter.com) with the job number.
---
## How it works, step by step

Everything happens inside Claude, in your book's folder. Claude asks, you answer; nothing is sent until you say OK, and nothing is ever uploaded to Amazon for you.

### 1. Install the plugin

**Writing the book with Claude?** The skill is in the free Ghost Writer plugin: see [Install Claude Ghost Writer](/guides/install-claude-ghost-writer/). Already have it? Update it to the latest version.

**Already have a finished book?** Install only [KDP Formatter](https://github.com/simonediroma/kdp-formatter). It works from Word, Markdown, PDF or EPUB. In Claude Code:

```
/plugin marketplace add simonediroma/kdp-formatter
/plugin install kdp-formatter@simonediroma-kdp
```

### 2. Run the command

Open Claude in your book's folder. With KDP Formatter, say *"Format my book for Amazon KDP"*. With Ghost Writer, run:

```
/ghost-writer:export-kdp
```

Your book doesn't have to be finished. If there is no final manuscript yet, Claude assembles a temporary one from your chapters and tells you which ones are still drafts.

### 3. Answer a few questions

Claude asks only what it can't work out from your project:

- **Formats**: Kindle eBook, paperback, or both.
- **Paperback**: trim size (6 × 9 in is the most common), paper (white, cream or colour), font and size, dedication, ISBN (free from KDP, or your own).
- **Cover**: your **front cover art, with the title already on it** (JPG or PNG, ideally 1600 × 2560 px or larger). We never create or change your art: we build the spine and the back around it, and keep the barcode area clear.
- **Back cover text and author bio.**
- **Listing**: Claude drafts the description, the 7 keywords and the 3 categories with you, and checks them against KDP's limits.
- **AI disclosure**: Claude explains what KDP asks and recommends an answer. You decide.

Already have your own print PDF or EPUB? Put them in the project (for example in a `kdp/` folder): Claude finds them and asks what each one is.

### 4. Look at the preview

Before uploading anything, Claude lists the files and asks for your OK. Then it sends your files and, about a minute later, opens your **preview page** in the browser:

- the full paperback cover (back, spine, front), the title page, the first chapter, two facing pages and the eBook cover, in low resolution with a watermark;
- the trim size, the page count and the spine width;
- every check we ran, with **how to fix** each problem.

Something to fix? Correct it in your project and run the command again. You get **3 previews per request**.

Your files and the preview are deleted 7 days after the upload.

### 5. Ask for the full pack

Tell Claude you want it, or click the button on the preview page. It's free. You can leave an email to get a download link that works on any computer, or skip it.

You don't have to decide right away: Claude reminds you the next time you open the project (`/ghost-writer:resume`). After 7 days it asks for the files again.

### 6. Download your pack

The full pack is built from the same files (about a minute). Claude downloads it, unpacks it into your project and walks you through `CHECKLIST.md`.

Your pack stays available for **12 months**: ask Claude for a new download link any time.

### 7. Publish on KDP

Follow `CHECKLIST.md`: it tells you which file goes in which KDP field, the print options to choose and what to copy from `metadata.json`. Then order a printed proof before you publish.

For the KDP account, the tax interview, royalties and pricing, see [Publish on Amazon KDP](/guides/publish-on-amazon-kdp/).

What we do with your files and your email: see the [privacy policy](/privacy/).
