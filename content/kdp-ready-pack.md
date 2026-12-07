---
title: KDP Ready Pack
type: kdp
layout: single
url: /kdp-ready-pack/
description: From your finished Ghost Writer book to Amazon KDP in minutes — print-ready paperback interior, full wrap cover with the spine worked out, optimised Kindle EPUB, eBook cover, listing and checklist. Launch price $23, then $29.
price: "$23"
regularPrice: "$29"
command: /ghost-writer:export-kdp
# false while /ghost-writer:export-kdp is not in a released plugin version: the page says "coming soon"
# and points to the agent route (the service itself is open). Set to true on the release.
pluginReleased: false
---
## How it works, step by step

Everything happens inside Claude, in your book's folder. Claude asks, you answer; nothing is sent until you say OK, and nothing is ever uploaded to Amazon for you.

### 1. Update the plugin

`/ghost-writer:export-kdp` arrives in the **next release of Ghost Writer** (coming soon). Until then, any AI agent that can read web pages and send files can request the pack for you: ask it to follow the [KDP Ready Pack instructions](/.well-known/agent-skills/kdp-ready-pack/SKILL.md?src=kdp-page). The service, the free preview and the price are the same.

Once the release is out, update the plugin: see [Install Claude Ghost Writer](/guides/install-claude-ghost-writer/).

### 2. Start the request

Open Claude in your book's folder and run:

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

### 4. Get the free preview

Before uploading anything, Claude shows you the price and asks for your OK. Then it sends your files and, about a minute later, opens your **preview page** in the browser:

- the full paperback cover (back, spine, front), the title page, the first chapter, two facing pages and the eBook cover, in low resolution with a watermark;
- the trim size, the page count and the spine width;
- every check we ran, with **how to fix** each problem.

Something to fix? Correct it in your project and run the command again. You get **3 free previews per book**.

If you don't buy, your files and the preview are deleted 7 days after the upload. We keep nothing.

### 5. Pay

Click **Get the full KDP Ready Pack** on the preview page, or follow the link Claude gives you. Payment is handled by Stripe, the merchant of record: VAT and sales tax are included where they apply.

You don't have to pay right away. Claude keeps the link and reminds you the next time you open the project (`/ghost-writer:resume`). If you pay after the 7 days, Claude asks to upload the files again, at no extra cost.

### 6. Download your pack

As soon as the payment arrives, the full pack is built from the same files (about a minute). Claude downloads it, unpacks it into your project and walks you through `CHECKLIST.md`.

Your pack stays available for **12 months**: ask Claude for a new download link any time.

### 7. Publish on KDP

Follow `CHECKLIST.md`: it tells you which file goes in which KDP field, the print options to choose and what to copy from `metadata.json`. Then order a printed proof before you publish.

For the KDP account, the tax interview, royalties and pricing, see [Publish on Amazon KDP](/guides/publish-on-amazon-kdp/).

What we do with your files and your email: see the [privacy policy](/privacy/).
