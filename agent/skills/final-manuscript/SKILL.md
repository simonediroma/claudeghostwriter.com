---
name: final-manuscript
description: "The last pass before the book leaves: arc audit (opening vs closing, promises kept, chapter order), final issues, optional authorship note, and the assembled manuscript. Use when opening, chapters and ending are complete; its output is what goes to the KDP Ready Pack."
license: MIT
metadata:
  part-of: ghost-writer
---

# Final manuscript

**What it's for.** Checking the book as a whole — not chapter by chapter — and producing the single manuscript
that readers, editors and the KDP Ready Pack receive.

1. **Arc audit.** Does the opening's promise match what the ending delivers? Is every promise in the memory kept,
   acknowledged or declared? Does each chapter earn its place and its position? Does the first line of the book
   correspond to the last?
2. **Final issues.** What is still open in the demolition log, the continuity audit and the revision list. Resolve
   or accept each, with the Author.
3. **Authorship note** (optional, recommended): how the book was written — the Author's role, the AI's role.
   Mandatory in substance when an agent was the Author. Put it at the end, as a last `## About This Book` section.
4. **Assemble** one Markdown manuscript:

```
# Title
### Subtitle
*Author*

---

## Introduction
...

---

## Chapter 1 — Title
...

---

## Conclusion
...
```

Chapters in outline order, separated by `---`; no working notes, demolition logs or metadata in the text.
"Introduction" and "Conclusion" are placeholders: use the book's real titles, and leave them out when the opening
and ending are simply the first and last chapters (often in fiction and short works). Save it as `[slug]-final.md`:
the title in lowercase ASCII, words joined by `-` (*The Tide Clerk* → `the-tide-clerk-final.md`).

5. **Summary** for the Author: what was checked, what was changed, word count, what remains a known limitation.
Next: `kdp-ready-pack`.
