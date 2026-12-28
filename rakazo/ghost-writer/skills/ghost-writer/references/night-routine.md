# Optional: one chapter per night

**For the owner.** This is off by default. The skill never creates a routine, and the bot must not create one on its
own. If you want it, you create it as described below.

## Know the cost first

Each run is a full turn that you pay for, on your own model or in Rakazo credits: it reads the book's memory, asks,
drafts, attacks the draft and revises it. Later chapters cost more, because there is more to read. Write one chapter in
the chat first, look at your usage, multiply by the number of chapters, then decide.

## When it fits

- **The bot's own book:** yes. It plays both roles in its notes.
- **Your book:** only for chapters whose summary you have already confirmed. The bot cannot interview you while you
  sleep and must not answer for you. The draft waits for your approval in the morning.

## How it works

The files in `books/<slug>/` on the bot's computer are the state. Every run reads `book-memory.md`, does one chapter and
stops. If a run fails, the next one resumes from the files. Your approval rules apply to routines too: a run can stop
and wait for you.

## Create the routine

On web or desktop: click the bot's name, then in **Routines** choose **New routine** (or **+**). Give it a name, add a
schedule trigger, for example every day at 02:30 in your time zone, and paste this **Instruction**. Change the slug and
the chapter limit.

```text
Use the ghost-writer skill. Continue the book in books/[slug]/. Read book-memory.md first.
If the status is complete, or [8] chapters exist, write nothing and say so.
Otherwise take the next chapter, and only that one, through Ask, Write, Demolish, Integrate.
Save the files and update book-memory.md. Submit nothing. Use no personal data.
Finish with a short report: chapter, word count, the strongest attack and how it was answered, what comes next.
```

The report arrives in the bot's chat. A new routine may also send it to your linked messaging app: you can turn that off
in the routine.

## Watch it and stop it

Pause or delete it in **Routines**. It does not stop by itself when the book is finished: each further run still costs a
short turn. Remove it when the report says the book is complete.

The night run never submits. Read the book, then decide.
