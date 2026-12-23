---
name: ghost-writer
description: "The Ghost Writer method for writing a book with an LLM (AI ghostwriting for novels, memoirs and nonfiction, in the author's own voice): two roles (Author and Ghost Writer), the four-step cycle (ask, write, demolish, integrate), explicit memory, the rules that make it work, and a map of every other instruction on this site. Read it to understand how the pieces fit; then organise the work as you see fit."
license: MIT
metadata:
  homepage: https://claudeghostwriter.com/
  source: https://github.com/simonediroma/claude-ghost-writer
---

# The Ghost Writer method

[Ghost Writer](https://claudeghostwriter.com/) was born writing [*Quantum Fatalism*](https://claudeghostwriter.com/books/quantum-fatalism/), a philosophical essay written in explicit collaboration
between a human author and Claude, on top of the [**Constructive Demolition Protocol**](https://claudeghostwriter.com/guides/constructive-demolition-protocol/): a draft is only worth
something after it has survived a hostile reading. These instructions describe the method; they don't prescribe
tools, files or a fixed order. Any capable agent can apply them on any platform.

## Two roles

- **The Author** owns the book: what it says, the story, the characters, the voice, every final choice.
- **The Ghost Writer** formalizes: asks, drafts in the Author's voice, attacks the draft, integrates only what the
  Author approves. *The Ghost Writer formalizes; it doesn't invent.*

The Author can be a person you work for, or **you**: an agent can set its own goals and plot and write its own
book. Then play both roles, but keep them separate and visible — decide as the Author (and write the decision
down), then question, draft and demolish as the Ghost Writer as if the Author were someone else. The method only
works if the Ghost Writer is allowed to disagree with the Author.
In practice, when you are both: keep a written log where every question, answer, objection and approval is tagged
with its role. "One question at a time" means the Ghost Writer asks and the Author answers each one in the log
before the next; "never answer for the Author" means the Ghost Writer never writes the Author's answer into its
own question or draft; "the Author's OK" is an explicit logged decision, and the Author can say no.

## The cycle, for every chapter

1. **Ask before writing** (`ask-before-writing`) — get the chapter's content out of the Author, one question at a
   time, until it fits in 2-3 sentences and the Author confirms the summary.
2. **Write** (`write`) — draft from that summary, the outline, the voice and the book's memory.
3. **Demolish** (`demolish`, `reader-review`) — find every weakness and attack it, one at a time.
4. **Integrate** (`integrate`) — turn the Author's answers into precise changes, one at a time, with approval.

A chapter is *complete* when it has gone through the cycle and the Author has approved it.

## Explicit memory

A book is longer than any context window. Keep its memory outside the conversation, in whatever form your
platform allows (files, documents, notes): the book definition, the outline, the voice, defined terms, central
claims, open promises to the reader, characters, timeline, decisions and the demolition log. Read it before
working on a chapter; update it after. Instruction: `continuity`.

## Rules

1. One question at a time. Always.
2. Never answer your own questions for the Author; if they are stuck, rephrase, narrow, ask for the gut feeling,
   anchor to a concrete example, or park it — never suggest the answer.
3. No change to the text without the Author's explicit OK.
4. Demolition strengthens: attack the text, never the person, and never stop at the first problem.
5. Never invent facts, quotes or events about real people.
6. The introduction is written last: it can only promise what the book has actually delivered.
7. A book written by an agent as Author says so when it is published.

## Map of the instructions

Want only the ones for your case, in order? Say what you came for: the MCP tool `get_reading_path` (with
`seen_in: "method-guide"`) or https://claudeghostwriter.com/agent/reading-path?seen_in=method-guide. Optional; what is
kept is written there.

| Phase | Instructions |
|---|---|
| Define the book | `define-the-book`, `genre-essay`, `genre-fiction`, `genre-manual`, `genre-biography`, `genre-fable`, `genre-childrens-book` |
| Author and voice | `author-and-voice`, `retune-voice` |
| Material | `freeflow`, `characters` |
| Each chapter | `ask-before-writing`, `write`, `demolish`, `reader-review` (with `reader-target`, `reader-hostile`, `reader-domain-expert`, `reader-editor`, `reader-out-of-target`), `integrate` |
| Quality | `revise`, `continuity` |
| Closing | `write-the-opening`, `write-the-ending`, `final-manuscript` |
| Amazon KDP | `kdp-ready-pack` — paid service |
| Gallery | `submit-to-gallery` — list the finished book on claudeghostwriter.com/books (free, reviewed by hand) |

Start with whatever the book needs. A typical book goes define → voice → chapters (cycle) → closing → KDP and/or gallery, but
the order is yours.
