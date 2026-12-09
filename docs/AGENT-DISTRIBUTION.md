# Distribuzione agli agenti: directory, marketplace, liste

Il sito è già agent-native (vedi [AGENT-READY.md](AGENT-READY.md)). Qui c'è tutto ciò che serve per farlo trovare
**fuori** dal sito. Ogni link porta un `?src=` diverso: `edge/agent_report.py` mostra già il canale di provenienza.

| Canale | `src` | Stato |
|---|---|---|
| MCP Registry ufficiale | `mcp-registry` | ✅ pubblicato (1.0.0) → ripubblicare 1.0.1 |
| Smithery | `smithery` | da fare |
| Glama | `glama` | da fare (serve per punkpeye) |
| PulseMCP | `pulsemcp` | da fare |
| mcp.so | `mcpso` | da fare |
| mcpservers.org | `mcpservers` | da fare |
| skills.sh | `skills-sh` | da fare (basta installare) |
| awesome-mcp-servers (punkpeye) | `awesome-mcp` | dopo Glama |
| awesome-claude-skills (Composio, travisvn) | `awesome-skills` | da fare |
| awesome-agent-skills (VoltAgent) | `awesome-agent-skills` | dopo qualche adozione |
| awesome-claude-code (hesreallyhim) | `awesome-claude-code` | solo via form web, a mano |
| Show HN / Reddit | `hn`, `reddit` | da fare |

---

## 0. Testi base (riusarli ovunque)

**Nome:** Ghost Writer
**Tagline (≤100 caratteri):** AI ghostwriter: write a novel, memoir or nonfiction book in your own voice, ready for Amazon KDP.
**Descrizione breve (1 riga, senza enfasi):**
Free, open instructions that let any AI agent ghostwrite a complete book with its author, in the author's voice: ask before writing, draft, hostile critique, integrate, then self-publish on Amazon KDP.

**Descrizione lunga:**
Ghost Writer is an AI ghostwriting method for Claude and any other agent. It writes a book *with* its author, never
instead of them: before every chapter it asks questions until the author's idea fits in two sentences, drafts in the
author's voice (fingerprinted from real writing samples), attacks the draft like a hostile reader, and applies only the
changes the author approves. It keeps an explicit memory of terms, claims, characters and timeline across chapters,
and closes with a final manuscript ready for Amazon KDP. Novels, memoirs, nonfiction, self-help and business books.

- Remote MCP server (streamable HTTP, no auth): `https://claudeghostwriter.com/mcp`, with 19 prompts/resources (start from `welcome`) and 3 read-only tools
- Agent Skills: `npx skills add simonediroma/claudeghostwriter.com`
- Claude Code plugin: https://github.com/simonediroma/claude-ghost-writer (MIT)

**Tag/categorie:** writing, books, ghostwriting, creative-writing, self-publishing, amazon-kdp, content, education
**Licenza:** MIT · **Autore:** Simone Di Roma · **Repo:** https://github.com/simonediroma/claude-ghost-writer

---

## 1. Directory MCP

### MCP Registry ufficiale: ripubblicare 1.0.1
`agent/registry/server.json` ha la nuova descrizione e la versione 1.0.1. Il registry non si aggiorna da solo:

```bash
mcp-publisher login http --domain claudeghostwriter.com --private-key "$MCP_REGISTRY_PRIVATE_KEY"
mcp-publisher publish agent/registry/server.json
```
(la chiave pubblica è in `static/.well-known/mcp-registry-auth`). PulseMCP, Glama e altri importano dal registry, quindi
questo passaggio aggiorna a cascata.

### Smithery: https://smithery.ai/new
- Scegliere **URL / remote server** → `https://claudeghostwriter.com/mcp?src=smithery`
- Smithery legge `/.well-known/mcp/server-card.json` (già presente) per nome, descrizione e tool.
- Nome: `ghost-writer` · Descrizione: *descrizione breve* · Homepage: `https://claudeghostwriter.com/?src=smithery`

### Glama: https://glama.ai/mcp/servers → "Add server"
- Repo: `https://github.com/simonediroma/claude-ghost-writer`
- Per rivendicare il server, aggiungere nella root **del repo del plugin** `glama.json`:
  ```json
  {
    "$schema": "https://glama.ai/mcp/schemas/server.json",
    "maintainers": ["simonediroma"]
  }
  ```
- Glama assegna il badge di punteggio richiesto da punkpeye/awesome-mcp-servers.

### PulseMCP: https://www.pulsemcp.com/submit
- URL: `https://claudeghostwriter.com/?src=pulsemcp` · Tipo: remote server · testo: *descrizione lunga*.
  (Importa anche dal registry ufficiale: il form accelera e permette di correggere la scheda.)

### mcp.so: https://mcp.so/submit
- Name: Ghost Writer · URL: `https://github.com/simonediroma/claude-ghost-writer` · Server URL:
  `https://claudeghostwriter.com/mcp?src=mcpso` · Description: *descrizione breve* · Tags come sopra.

### mcpservers.org: https://mcpservers.org/submit
- Name, URL repo, *descrizione breve*, categoria **Other / Writing**. Endpoint: `https://claudeghostwriter.com/mcp?src=mcpservers`

---

## 2. Marketplace di skill

### skills.sh (Vercel)
Le skill sono già installabili (verificato: il CLI trova le 19 skill in `agent/skills/`):
```bash
npx skills add simonediroma/claudeghostwriter.com          # tutte
npx skills add simonediroma/claudeghostwriter.com --skill welcome
```
skills.sh elenca i repo in base alle installazioni: basta che qualcuno installi. Il comando è nel README e va messo
anche in `/learn/` e nei post (sezione 5).

### Claude Code plugin marketplace
Il plugin è già nella directory ufficiale (`installUrl` in `hugo.toml`) e nel marketplace
`simonediroma/claude-ghost-writer`. Nel repo del plugin, controllare che `.claude-plugin/marketplace.json` abbia
`description` e `keywords` allineati a quelli della sezione 0 (`ghostwriter`, `write a book`, `novel`, `memoir`,
`nonfiction`, `amazon-kdp`, `self-publishing`).

---

## 4. Descrizioni orientate alle ricerche (fatto in questo branch)

Gli agenti scelgono server e skill leggendo le descrizioni: ci vanno le parole che usano gli utenti.

| File | Cambio |
|---|---|
| `agent/registry/server.json` | descrizione nuova (97 caratteri), versione 1.0.1 |
| `static/.well-known/mcp/server-card.json` | descrizione con generi, metodo, KDP; versione 1.0.1 |
| `static/.well-known/ai-catalog.json` | più `representativeQueries` (memoir, nonfiction, self-publish, Codex…) |
| `static/agent-tools.js` | titolo e istruzioni del server; `read_welcome` dice *quando* usarlo |
| `agent/skills/{welcome,ghost-writer,define-the-book,write,kdp-ready-pack}` | trigger espliciti ("Use when a user wants to write a book…") |

---

## 5. Liste "awesome" e community

Regola generale: una riga, descrittiva, niente tono pubblicitario, niente emoji (salvo la legenda di punkpeye).

### punkpeye/awesome-mcp-servers (~99k ⭐), PR
Sezione **🎨 Art & Culture** (non c'è una sezione Writing), ordine alfabetico. Prerequisito: scheda Glama.
```markdown
- [simonediroma/claude-ghost-writer](https://github.com/simonediroma/claude-ghost-writer) [![simonediroma/claude-ghost-writer MCP server](https://glama.ai/mcp/servers/simonediroma/claude-ghost-writer/badges/score.svg)](https://glama.ai/mcp/servers/simonediroma/claude-ghost-writer) 📇 ☁️ - AI ghostwriting method for writing a novel, memoir or nonfiction book with its author, in the author's voice, from outline to Amazon KDP. Remote server at `https://claudeghostwriter.com/mcp?src=awesome-mcp`.
```
Titolo PR: `Add Ghost Writer (book ghostwriting)`

### ComposioHQ/awesome-claude-skills (~81k ⭐), PR
Sezione **Communication & Writing**, ordine alfabetico:
```markdown
- [ghost-writer](https://github.com/simonediroma/claude-ghost-writer) - Write a complete book with its author in their voice: structured questions before each chapter, drafting, hostile critique and approved-only edits, cross-chapter memory, Amazon KDP-ready manuscript. *By [@simonediroma](https://github.com/simonediroma)*
```

### travisvn/awesome-claude-skills (~16k ⭐), PR
Tabella **Individual Skills**:
```markdown
| [Ghost Writer](https://github.com/simonediroma/claude-ghost-writer) | Ghostwrite a novel, memoir or nonfiction book with its author, in their voice: ask, draft, demolish, integrate, then an Amazon KDP-ready manuscript |
```

### VoltAgent/awesome-agent-skills (~38k ⭐), PR (più avanti)
Accettano solo skill con adozione reale: proporla dopo i primi segnali (installazioni skills.sh, stelle). Formato:
```markdown
- **[simonediroma/claude-ghost-writer](https://github.com/simonediroma/claude-ghost-writer)** - Write a complete book with its author in their voice, with critique cycles, cross-chapter memory and an Amazon KDP-ready manuscript
```

### hesreallyhim/awesome-claude-code (~60k ⭐), solo form web, compilato da una persona
Niente PR né `gh` (rischio ban). Form: https://github.com/hesreallyhim/awesome-claude-code/issues/new?template=recommend-resource.yml
- Categoria: Agent Skills / Plugins · Nome: Ghost Writer · Link: repo del plugin
- Descrizione: `Claude Code plugin for writing a complete book with its author, in the author's voice: structured questions before each chapter, drafting, hostile critique, approved-only edits, cross-chapter memory and an Amazon KDP-ready manuscript.`

### Show HN (`src=hn`)
**Titolo:** `Show HN: Ghost Writer – an AI ghostwriting method that asks before it writes`
**URL:** `https://claudeghostwriter.com/?src=hn`
**Testo:**
> Most AI book writers generate text and hand it to you. Ghost Writer does the opposite: before every chapter it
> interviews the author until the idea fits in two sentences, drafts in their voice (fingerprinted from real samples),
> then attacks its own draft like a hostile reader and applies only the fixes the author approves.
>
> It started as a Claude Code plugin (MIT). The method now works with any agent: the site exposes it as Agent Skills
> (`npx skills add simonediroma/claudeghostwriter.com`), a remote MCP server (`/mcp`, no auth) and an A2A card.
> A few books written with it are in the gallery. Feedback on the method is welcome, especially from people who write.

### Reddit (`src=reddit`)
- **r/ClaudeAI**, flair *Built with Claude*: titolo `I built a Claude plugin that interviews you before writing each chapter of your book`; testo = Show HN adattato, link `?src=reddit`.
- **r/mcp**: titolo `Remote MCP server for writing books: prompts-first, no tools that write for you`; spiegare la scelta "instructions, not tools" e incollare l'endpoint.
- **r/selfpublish**: solo se si discute il metodo; lì l'autopromozione è vietata.

---

## Dopo l'invio
1. Dopo 1–2 settimane: `python3 edge/agent_report.py --days 14 --site claudeghostwriter.com` (con `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`) → canali per `src`.
2. Aggiornare la tabella in cima a questo file.
3. Ripetere le PR rifiutate quando cresce l'adozione (stelle, installazioni).

## Metadati GitHub (a mano: il proxy dell'agente non può scriverli)
- **claudeghostwriter.com** → About: descrizione `Website, remote MCP server and Agent Skills of Ghost Writer: write a book (novel, memoir, nonfiction) with any AI agent, in the author's voice, ready for Amazon KDP.` · topics: `mcp-server remote-mcp-server agent-skills a2a llms-txt ghostwriting ai-writing book-writing amazon-kdp self-publishing claude-skills hugo`
- **claude-ghost-writer** → aggiungere ai topic: `ghostwriter mcp-server amazon-kdp self-publishing novel-writing memoir`
