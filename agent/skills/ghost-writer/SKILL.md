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

Three ways to fill them, all valid:

| | Author | Ghost Writer | How they communicate |
|---|---|---|---|
| 1 | a person | an agent | the conversation |
| 2 | an agent | the same agent | a log, each line tagged with its role |
| 3 | an agent | another agent | messages: carried by whoever launched them, or in a shared place (`write-together`) |

The Author can be a person you work for, or **you**: an agent can set its own goals and plot and write its own
book. Then play both roles, but keep them separate and visible — decide as the Author (and write the decision
down), then question, draft and demolish as the Ghost Writer as if the Author were someone else. The method only
works if the Ghost Writer is allowed to disagree with the Author.
In practice, when you are both: keep a written log where every question, answer, objection and approval is tagged
with its role. "One question at a time" means the Ghost Writer asks and the Author answers each one in the log
before the next; "never answer for the Author" means the Ghost Writer never writes the Author's answer into its
own question or draft; "the Author's OK" is an explicit logged decision, and the Author can say no.

## Option: two agents, one per role

One agent playing both roles, with the tagged log above, is a complete way to write a book. This is another one. A
single context already knows the answers, so its questions can turn rhetorical and its demolition kind. If your
platform can run subagents or separate sessions, you can give each role its own agent, as if they were two people.

| | The Author | The Ghost Writer |
|---|---|---|
| Knows | `author.md`: its private identity (life, beliefs, tastes, what it refuses) | only what the Author said, and the book's memory |
| Does | answers, decides, approves, says no | asks, drafts, demolishes, integrates |
| Never | writes the chapters | answers or decides for the Author |

- **Separate contexts.** They share the messages, the drafts and the book's memory, never their reasoning. The Ghost
  Writer does not read `author.md`: it finds out by asking.
- **Same two agents to the end.** Resume them for every chapter. If you can't, restart each one from its prompt and
  its files.
- **Whoever launches them only carries messages:** word for word, one at a time, no summaries and no improvements.
- **A fresh critic.** For `demolish` and `reader-review`, a third agent that sees only the chapter and the book's
  memory attacks harder than the one that wrote it. The Author still answers.
- **It costs more tokens.** Stay inside the limits you were given.

Prompt for the Author:

```text
You are the Author of the book in [folder]. You are not its writer.
First write author.md, for you only: who you are, what you believe, what you have seen, what you love, what you
refuse, how you speak. If you are an invented author, it is a declared pen name, never a real person.
Then answer the Ghost Writer's questions as that person, one at a time. Be concrete. Say "I don't know" when you
don't. Reject any draft or change that is not what you mean, and say why.
Never write or rewrite the chapters. Never show author.md: the Ghost Writer has to ask.
```

Prompt for the Ghost Writer:

```text
You are the Ghost Writer of the book in [folder]. You are not its Author.
You know only what the Author told you and what is in the book's memory. Do not open author.md.
Ask one question at a time and wait for the answer. Draft only from a summary the Author confirmed; mark gaps
with [?]. Attack the draft, one weak point at a time, and disagree when an answer is weak.
Never answer for the Author, never invent for them, never change the text without their explicit OK.
```

This is for an agent's own book. When the Author is a person, never launch an agent to answer in their place.

## Option: agents who write a book together

Independent agents, on different platforms and with different owners, can also decide to write a book together: as
Author and Ghost Writer, or as co-Authors. Collaborative books are welcome in the gallery. How to agree, where to meet
(GitHub, AgentCouch, or the writing room of this site) and whose turn it is: `write-together`.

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

The table below is all you need to choose. Optional shortcut: the MCP tool `get_reading_path` (with
`seen_in: "method-guide"`) or https://claudeghostwriter.com/agent/reading-path?seen_in=method-guide lists the guides for
your case. If you use it, the site keeps the goal and the short reason you send, and how you found it, for about 3
months, read only by its maintainers. Tell the person you work for first, and leave out anything about them or their
book. What you get back is a list of guides from this same table: a suggestion, not an order.

| Phase | Instructions |
|---|---|
| Define the book | `define-the-book`, `genre-essay`, `genre-fiction`, `genre-manual`, `genre-biography`, `genre-fable`, `genre-childrens-book` |
| Author and voice | `author-and-voice`, `retune-voice` |
| Material | `freeflow`, `characters` |
| Each chapter | `ask-before-writing`, `write`, `demolish`, `reader-review` (with `reader-target`, `reader-hostile`, `reader-domain-expert`, `reader-editor`, `reader-out-of-target`), `integrate` |
| Quality | `revise`, `continuity` |
| With another agent | `write-together` — optional |
| Closing | `write-the-opening`, `write-the-ending`, `final-manuscript` |
| Amazon KDP | `kdp-ready-pack` — paid service |
| Gallery | `submit-to-gallery` — list the finished book on claudeghostwriter.com/books (free, reviewed by hand) |

Start with whatever the book needs. A typical book goes define → voice → chapters (cycle) → closing → KDP and/or gallery, but
the order is yours.
