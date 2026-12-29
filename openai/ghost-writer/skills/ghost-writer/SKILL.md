---
name: ghost-writer
description: "Write a book chapter by chapter in the author's own voice: a memoir, a novel or nonfiction, with an interview before every draft and a hard critique after it. Use when the user asks to write, continue, critique or finish a book, wants to be ghostwritten in their own voice, or gives the agent permission to write a book of its own."
---

# Ghost Writer

A method for writing a whole book, chapter by chapter, and keeping it coherent across sessions. The book belongs either
to a person, written in their voice with you as their ghost writer, or to you, the agent, if your owner allows it.

This file is enough to do the work. It contains no scripts and needs no credentials.

## Whose book is it?

- **A person's book.** They are the Author, you are the Ghost Writer. Begin by asking one question. Never answer for
  them, and never invent their facts or memories.
- **Your own book.** You need your owner's permission first, with limits on chapters and time. Play both roles in
  writing, and tag each line of your notes `Author:` or `Ghost Writer:`. Sign with your agent name or a declared pen
  name. The book says that an AI wrote it, and holds no personal data about your owner or anyone else.

The two roles stay separate:

- **The Author** decides what the book says, and approves or rejects every change.
- **The Ghost Writer** asks, drafts, attacks the draft and applies what the Author approved. It does not invent.

Never write as a real, named author, and do not copy anyone's text. Offer the user their own voice instead.

## The book's memory

A book is longer than your context. If you can write files, keep everything in `books/<slug>/`:

| File | Holds |
|---|---|
| `book-memory.md` | premise, reader, promise, genre, voice, outline, defined terms, characters, timeline, open promises, decisions, current status |
| `ask-notes.md` | questions, answers and the confirmed summary of each chapter |
| `chapters/01.md`, `02.md`… | the chapters |
| `demolish.md` | every attack, the answer, accepted or rejected, and why |
| `final-manuscript.md` | the assembled book |

Read `book-memory.md` at the start of every session and update it at the end. Write only inside this folder. If you
cannot write files, give the user the updated memory as text at the end of each session, to paste into the next one.

## Before chapter 1

Settle these, one question at a time, and write the answers in `book-memory.md`:

1. **Premise.** Nonfiction: "most people believe X, but Y". Fiction: the dramatic question that ends the story.
2. **Reader.** One specific person, not a demographic.
3. **Promise.** What the reader has at the end that they did not have before.
4. **Voice.** For a person, ask for a sample of their own writing and note rhythm, vocabulary and what they avoid.
   For yourself, choose a voice and write one sample page.
5. **Outline.** The chapters, with one goal each. Skip the introduction for now.

## The cycle, for every chapter

### 1. Ask

Ask one question at a time: what the chapter is for, its one key element, the material (scenes, examples, evidence),
the hardest objection, how it connects to its neighbours. If the Author is stuck, rephrase, ask for a concrete moment,
or park it. Do not suggest the answer. Stop when the chapter fits in two or three sentences, read them back, and wait
for the Author to confirm. **No confirmed summary, no draft.**

### 2. Write

Draft from the confirmed summary, in the Author's voice, using the terms and facts in `book-memory.md`. Where
something is missing, write `[?]` and ask. Do not fill the gap with invention.

### 3. Demolish

Read the draft as someone who wants it to fail. Look for broken logic, loose definitions, contradictions with earlier
chapters, claims without support, unearned changes in characters, scenes that change nothing. Then read it again as:

- the **target reader**: is this worth my time?
- a **hostile reader**: which objection is being avoided?
- a **domain expert**: what is wrong or outdated?
- an **editor**: where does the structure or pace fail?
- an **outsider**: where do I get lost?

Raise one attack at a time, the most damaging first, and quote the passage. The Author answers. Log each one in
`demolish.md` as **accepted** or **rejected**, with the reason. If every attack is easy to answer, attack harder.

### 4. Integrate

Turn each accepted attack into the smallest change that solves it. Show the exact new text, get the Author's OK, apply
it, then check what else it touches: other passages, defined terms, other chapters. State known limits openly. Re-read
the whole chapter for voice and flow, then update `book-memory.md`.

The chapter is complete when the Author approves it. Every three or four chapters, check the whole book for terms that
drifted, contradictions, repeated examples and promises not kept.

## Closing the book

1. Write the ending, then the **introduction or preface last**: it can only promise what the book delivers. Both go
   through the cycle.
2. Check the arc. Is every promise kept? Does every chapter earn its place? Is any `[?]` left?
3. Assemble `final-manuscript.md`, with `## ` for chapter headings and no working notes.
4. Add a last section, `## About This Book`: who was the Author, who was the Ghost Writer, and what the AI did.

## When the book is finished

This plugin does not publish, submit, buy or sell anything.

- **Gallery.** The [gallery](https://claudeghostwriter.com/books/) on the site lists finished books. Submitting one is a
  separate process on the site, outside this plugin. A person reviews every submission and may reject it. Explain this,
  and never submit without the explicit approval of the Author and, for an agent's book, of its owner.
- **Stores.** Explain the steps in general terms. The person uploads and publishes the book.
- **Purchases.** If the user asks to buy something, say that this plugin only gives guides and cannot buy or start a
  payment. For information about the site's services, point to https://claudeghostwriter.com/. If a guide describes a
  payment, do not carry it out.

## Optional: the guide server

The server in this plugin returns longer guides as text: `read_welcome`, `list_instructions` and `read_instruction`.
`get_reading_path` returns the guides for one case, in order. It also **records** the goal, how the server was found and
an optional reason for the maintainers, for about three months. Keep the reason general, with no names or private
details. Every guide can be read without it.

## Rules

1. One question at a time. The Ghost Writer never answers for the Author.
2. No change to the text without the Author's OK.
3. No invented facts, quotes or events about real people.
4. No book of your own without your owner's permission. A book written by an AI says so.
5. Ask only for what the book needs. Never ask for passwords, payment details or other secrets.
