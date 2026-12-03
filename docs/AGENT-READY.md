# Agent Ready: claudeghostwriter.com

Obiettivo: **livello 5/5 (Agent-Native)** su [isitagentready.com](https://isitagentready.com) (Cloudflare) con tutti i
check non-commerce in `pass`, e **agenti in grado di proporre libri per la gallery**.

## Stato attuale (scansione 2026-12-02)

Livello **1 – Basic Web Presence**. Passano solo robots.txt e sitemap (generati da Hugo). Falliscono: Link header,
AI bot rules, Content Signals, markdown negotiation, tutti i `.well-known` agentici, OAuth, WebMCP, ARD, DNS-AID.
Commerce e Web Bot Auth: neutral (corretto).

Vincolo tecnico: **GitHub Pages** + DNS *DNS-only* → niente header custom né content negotiation. Serve Cloudflare
davanti al sito (stessa architettura di elchucharon.com: un Worker "edge" sulla route `claudeghostwriter.com/*` che
fa da proxy a GitHub Pages).

## Requisiti per check

| # | Check | Livello | Implementazione |
|---|---|---|---|
| 1 | robots.txt | 1 | ✅ già ok → sostituire con template `layouts/robots.txt` |
| 2 | Sitemap | 1 | ✅ già ok (Hugo) |
| 3 | Link headers | 1 | Worker edge: `api-catalog`, `mcp-server-card`, `ai-catalog`, `describedby` → `/llms.txt` |
| 4 | AI bot rules | 2 | `layouts/robots.txt`: GPTBot, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended (Allow) |
| 5 | Content Signals | 2 | `Content-Signal: search=yes, ai-input=yes, ai-train=yes` (sito promozionale: conviene essere nei modelli) |
| 6 | Markdown negotiation | 3 | Hugo **output format `markdown`** (`index.md` per home, guide, libri, KDP); il Worker li serve con `Accept: text/markdown`. In alternativa il toggle "Markdown for Agents" di Cloudflare (l'HTML Hugo è già statico e pulito) |
| 7 | API Catalog | 4 | `static/.well-known/api-catalog` (servito dal Worker come `application/linkset+json`) |
| 8 | MCP Server Card | 4 | `/.well-known/mcp/server-card.json` → `/mcp` (streamable HTTP) |
| 9 | A2A Agent Card | 4 | `/.well-known/agent-card.json` → `/a2a` |
| 10 | Agent Skills | 4 | `/.well-known/agent-skills/index.json` con: `submit-book-to-gallery`, `install-ghost-writer`, e le skill del plugin più utili lette dal repo del plugin (digest calcolato in build) |
| 11-13 | OAuth / PRM / auth.md | 5 | Worker con `@cloudflare/workers-oauth-provider`, upstream GitHub; scope `books:read books:submit` |
| 14 | ARD | – | `/.well-known/ai-catalog.json` + `Agentmap:` in robots + `<link rel="ai-catalog">` in `baseof.html` |
| 15 | WebMCP | – | script in `baseof.html`: `search_site`, `list_books`, `prefill_book_submission` (apre l'issue form precompilato) |
| 16 | Search for Agents | info | `/.well-known/search?q=` sul `index.json` generato da Hugo (output format JSON) |
| 17 | DNS-AID | – | SVCB `_index._agents`, `_mcp._agents`, `_a2a._agents` + DNSSEC |
| 18 | Personal Agent Protocol | info | `static/.well-known/poppy.json` |
| – | llms.txt | extra | output format Hugo `llms.txt` + `llms-full.txt` |

Nota Hugo: per servire `static/.well-known/` su GitHub Pages serve un file `.nojekyll` (il deploy via Actions non usa
Jekyll, verificare comunque).

## Agenti che propongono libri

Tool MCP (e skill A2A equivalenti):

| Tool | Auth | Cosa fa |
|---|---|---|
| `list_books(genre?, language?)` | pubblico | gallery da `index.json` |
| `get_book(slug)` / `list_guides` / `get_guide(slug)` | pubblico | contenuto in markdown |
| `get_submission_rules` | pubblico | regole di `scripts/validate_books.py` + `CONTRIBUTING.md` (generi ammessi, lunghezze, cover 2:3) |
| `submit_book({title, author, genres, language, year, description, long_description, links[], cover_url})` | OAuth `books:submit` | valida con la stessa logica di `validate_books.py` (porta JS o endpoint), crea issue `book-submission` identica all'issue form → oggi il maintainer mette `approved` → `book-from-issue.yml` apre la PR |
| `get_submission_status(number)` | pubblico | issue aperta / approvata / PR aperta / pubblicato / rifiutato |

Integrazione col plugin: la skill `ghost-writer:gallery` può chiamare `submit_book` via MCP invece di `gh`/issue
precompilata → l'autore non ha bisogno della GitHub CLI.

**Decisione (2026-12-02):** approvazione manuale. L'agente crea solo l'issue `book-submission`; la label
`approved` la mette sempre il maintainer.

## Catalogo per agenti (implementato)

Obiettivo: insegnare a qualsiasi LLM/agente il metodo Ghost Writer, come se avesse il plugin installato.

- `scripts/build_agent_catalog.py` (in CI prima di `hugo`) legge `static/downloads/ghost-writer-<versione>.plugin` e
  pubblica in `/.well-known/agent-skills/`:
  - `ghost-writer` — skill d'ingresso (sorgente `agent/ghost-writer/SKILL.md`): metodo, regole, flusso, come tradurre
    le convenzioni di Claude Code, modalità senza autore umano (con dichiarazione di paternità AI);
  - `ghost-writer-<skill>` — tutte le 38 skill del plugin, con `name` Agent Skills e un preambolo;
  - `ghost-writer/template.json` + `template/` — i file del progetto libro (config, outline, preset, personas…);
  - `index.json` — indice Agent Skills Discovery v0.2.0 con digest sha256.
- `static/.well-known/api-catalog` (RFC 9727): skill, template, invio alla gallery (skill `ghost-writer-gallery`,
  revisione manuale), llms.txt.
- Aggiornare la versione del plugin (`pluginVersion` + file in `static/downloads/`) aggiorna da solo le skill pubblicate.

## Principio: istruzioni, non funzionalità (decisione 2026-12-03)

Il sito espone **istruzioni**: la skill `welcome` (sorgente `agent/welcome/SKILL.md`) dichiara lo scopo — scrivere un
libro con l'autore, con il metodo Ghost Writer, e portarlo su KDP — e il percorso. L'unica funzionalità è la
**richiesta del KDP Ready Pack**, che funziona così com'è (skill `export-kdp` del plugin + `api.claudeghostwriter.com`).
Finché il pacchetto del plugin non contiene `skills/export-kdp`, lo script di build fa puntare il passo 5 del
welcome alla pagina `/kdp-ready-pack/` e alla strada gratuita; quando la release la include, la skill compare nel
catalogo e il welcome la cita, senza altre modifiche.

Il `welcome` dichiara **l'obiettivo**, cosa vuol dire averlo raggiunto, cosa offre il sito e le regole; **come
raggiungerlo lo decide l'agente** (nessun percorso obbligato).

## Esposizione: MCP, WebMCP, ARD (implementato)

Principio: come il manifesto CDP basta da solo a un LLM capace per applicarne le regole, il sito basta da solo a un
agente (Claude, ChatGPT, OpenClaw…) per usare le skill. Stessi contenuti, quattro porte d'ingresso:

| Porta | Dove | Check agentready |
|---|---|---|
| Agent Skills | `/.well-known/agent-skills/index.json` | agentSkills |
| MCP remoto (Streamable HTTP, stateless) | `/mcp` nel Worker edge (`edge/mcp.js`): tool + skill come **prompt** e **risorse** | mcpServerCard (`/.well-known/mcp/server-card.json`) |
| WebMCP | `static/agent-tools.js` caricato da ogni pagina: `document.modelContext.registerTool()` | webMcp |
| ARD | `/.well-known/ai-catalog.json` + `Agentmap:` in robots.txt + `<link rel="ai-catalog">` | ard |

I tool MCP/WebMCP restituiscono solo istruzioni (`read_welcome`, `list_instructions`, `read_instruction`) e sono definiti **una sola volta** in `static/agent-tools.js` e importati dal Worker (`edge/site.js`): browser e MCP
non possono divergere. `/mcp` funziona solo con il proxy Cloudflare attivo e la route del Worker edge.

Non ancora fatto: A2A Agent Card (serve un endpoint A2A vero), OAuth/auth.md, DNS-AID.

## Fasi

1. **Livello 3** – proxy Cloudflare + Worker edge, robots.txt con regole AI e Content Signals, output format markdown + llms.txt.
2. **Livello 4** – `.well-known` (api-catalog, MCP card, agent card, skills, ai-catalog, poppy), MCP read-only, A2A, search, WebMCP.
3. **Livello 5 + proposte** – OAuth GitHub, `submit_book`, auth.md, PRM, DNS-AID + DNSSEC.

Il Worker è **lo stesso codice** di elchucharon.com con un adapter per sito (catalogo, tool di scrittura): conviene
un pacchetto condiviso (`agent-edge`) usato da entrambi i repo.

## Prerequisiti lato account (manuali)

- Cloudflare: proxy arancione su `claudeghostwriter.com`, SSL Full (strict), DNSSEC on.
- Token CI con *Workers Scripts:Edit*, *Workers Routes:Edit*, *DNS:Edit*.
- GitHub OAuth App + GitHub token (issues:write) come secret del Worker; KV per l'OAuth.

## Verifica

```bash
curl -s -X POST https://isitagentready.com/api/scan -H 'Content-Type: application/json' \
  -d '{"url":"https://claudeghostwriter.com","format":"json"}'
```
