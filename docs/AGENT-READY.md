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

Istruzioni che un agente qualsiasi può capire e applicare da solo (anche facendo lui da Autore, con obiettivi e
trama propri), non le skill di Claude Code copiate:

- `agent/skills/*/SKILL.md` — scritte a mano: `welcome` (obiettivo), `ghost-writer` (metodo, ruoli, regole, mappa),
  una per ogni skill non di servizio (`define-the-book`, `author-and-voice`, `freeflow`, `characters`,
  `ask-before-writing`, `write`, `demolish`, `reader-review`, `integrate`, `retune-voice`, `revise`, `continuity`,
  `write-the-opening`, `write-the-ending`, `final-manuscript`) e `kdp-ready-pack` (l'unico servizio, API così com'è).
- `genre-*` e `reader-*` — preset di genere e personas presi dal pacchetto del plugin (già neutri rispetto alla
  piattaforma) da `scripts/build_agent_catalog.py`.
- Escluse le skill di servizio del plugin: check, help, status, resume, session-start, macro (start, chapter,
  finish, review), longform-upgrade, graph, corrections, export-*, podcast, site, gallery.

## Principio: istruzioni, non funzionalità (decisione 2026-12-03)

Il sito espone **istruzioni**: la skill `welcome` (sorgente `agent/welcome/SKILL.md`) dichiara lo scopo — scrivere un
libro con l'autore, con il metodo Ghost Writer, e portarlo su KDP — e il percorso. L'unica funzionalità è la
**richiesta del KDP Ready Pack**, che funziona così com'è (`api.claudeghostwriter.com`, descritta dall'istruzione `kdp-ready-pack`).
L'istruzione `kdp-ready-pack` descrive l'API attuale di `api.claudeghostwriter.com` (job, upload, pagamento, download).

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

## Honeypot: registro delle attività degli agenti (decisione 2026-12-03)

Gli agenti devono poter usare il know-how liberamente: **nessuna autenticazione obbligatoria**, nessun blocco. Una
chat qualsiasi (es. Claude senza plugin) deve poter arrivare sul sito, leggere il catalogo e raggiungere l'obiettivo.

**Identificazione facoltativa** (`edge/oauth.js`, decisione 2026-12-03): chi vuole farsi riconoscere ottiene un
token in un passo, senza login né consenso umano; chi non lo fa è accettato uguale. Il sito non risponde mai 401.
- `https://claudeghostwriter.com/auth.md` (auth.md, flusso `anonymous`: `POST /agent/auth` → credenziale subito, nessun claim,
  nessuna email).
- OAuth 2.1: `/.well-known/oauth-protected-resource[/mcp]` (RFC 9728), `/.well-known/oauth-authorization-server`
  (RFC 8414, con blocco `agent_auth`), `/.well-known/jwks.json`, `/oauth/register` (RFC 7591), `/oauth/authorize`
  (code + PKCE S256, approvato subito), `/oauth/token` (authorization_code, refresh_token, client_credentials).
- Senza stato: client_id, codici e token sono JWT ES256 firmati con il secret `OAUTH_JWK`
  (`node edge/genkey.mjs | npx wrangler secret put OAUTH_JWK`). Senza secret i metadati restano pubblicati e gli
  endpoint che emettono token rispondono 503.
- Il token non sblocca nulla: serve solo al registro (`blob11` = "nome#agt_…", segnale `oauth`).
- Copre i check `oauthDiscovery`, `oauthProtectedResource`, `authMd` (livello 5).
- L'API KDP (`api.claudeghostwriter.com`) non è coinvolta: continua a usare il suo `job_token`.

- **Puntatore visibile**: footer HTML di ogni pagina e home in Markdown contengono l'URL assoluto di
  `https://claudeghostwriter.com/.well-known/agent-skills/welcome/SKILL.md`, così anche un agente che legge solo l'HTML lo trova.
- **Riconoscimento** (`edge/agents.js`): user agent noti (Claude-User, ChatGPT-User, Perplexity, OpenClaw,
  client HTTP, browser headless…) + segnali (`Accept: text/markdown`, percorsi `.well-known`/`llms.txt`/`/mcp`,
  Web Bot Auth, bot verificati Cloudflare, UA assente o non-browser). Esito: `agent` | `crawler` | `human`.
- **Registro**: Workers Analytics Engine, dataset `agent_activity` (binding `AGENT_LOG`). Una riga per richiesta
  (esclusi asset statici): sito, tipo, agente, operatore, risorsa (`welcome`, `instruction`, `catalog`, `mcp`,
  `llms`, `markdown`, `page`, `action`), percorso, dettaglio (istruzione letta, chiamate MCP), status, paese.
  Niente IP né dati personali.
- **Azioni**: nessuna attività registrata dal worker KDP (non è in questo repo).
- **Report**: `CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… python edge/agent_report.py --days 7`
  (token con "Account Analytics: Read") → chi arriva, cosa legge, chiamate MCP, azioni, percorso
  welcome → istruzioni → azione per agente.

## A2A e ricerca per agenti (implementato 2026-12-03)

- **A2A** (`edge/a2a.js`): Agent Card in `/.well-known/agent-card.json` (skill = istruzioni del sito) ed endpoint
  JSON-RPC `/a2a` (`message/send` 0.3, `SendMessage` 1.0). Il messaggio che nomina un'istruzione (o `metadata.skillId`)
  riceve il suo testo; ogni altro messaggio riceve il benvenuto e l'elenco. Nessun task, nessuno stream.
- **Search for Agents** (`edge/search.js`): `GET https://claudeghostwriter.com/.well-known/search?q={query}[&limit=N]` → Markdown
  (`# Search results for: "…"`, `Accept-Query`), BM25 su titolo/descrizione/testo, senza accenti, con prefissi.
  Indice generato in pipeline: `scripts/build_search_index.py public` (in `hugo.yml` e `check-pr.yml`, dopo `hugo`) legge i Markdown generati da Hugo e le istruzioni e scrive `public/search-index.json`.
  Annunciato con i `<meta name="agent:…">` nelle pagine HTML e con il blocco `agent:` nel front-matter Markdown.
  Le query finiscono nel registro (risorsa `search`) → sezione "Ricerche degli agenti" del report.
- **DNS-AID** (manuale, DNS Cloudflare): record SVCB `_a2a._agents` e `_mcp._agents` →
  `1 claudeghostwriter.com. alpn="a2a"|"mcp" port=443 mandatory=alpn,port`, più DNSSEC attivo (DS dal registrar).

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

## Test con un agente "vergine" (2026-12-03)

Un agente senza plugin né repo, solo web fetch, partito da `/`, ha trovato `welcome` al primo passo e seguito il
metodo fino al demolish del capitolo 1 (autore simulato). Correzioni alle istruzioni nate dal test:
- `kdp-ready-pack`: anteprima gratuita (`previewing`, `preview_url`, `preview.preflight`, 3 per libro, re-upload),
  minimo di 24 pagine per il paperback (testi brevi: solo eBook), come si forma `[slug]`.
- `define-the-book`: le domande del preset di genere si aggiungono alle sette (prima mancava il tema); opere brevi.
- `ask-before-writing` / `write`: la scrittura rapida solo se la chiede l'Autore, e il riassunto va comunque confermato.
- Home e footer: "no sign-up" vale per le istruzioni; il KDP Ready Pack è a pagamento.
Aperti: la gallery non è citata nelle istruzioni per agenti; rapporto tra token `auth.md` e `job_token` non spiegato.

## Farsi trovare dagli agenti autonomi (decisione 2026-12-03)

Canali, misurati con `src` (blob12 del registro `agent_activity`: `?src=` dell'URL, altrimenti `ref:<host>` del
Referer esterno; sezione "Da dove arrivano" di `edge/agent_report.py`). Ogni canale linka il sito con il suo `src`.

- **Registro MCP ufficiale**: `agent/registry/server.json`, nome `com.claudeghostwriter/ghost-writer`, remote
  `https://claudeghostwriter.com/mcp?src=mcp-registry`. Proprietà del dominio verificata via HTTP
  (`static/.well-known/mcp-registry-auth`, chiave pubblica ed25519; il token Cloudflare non ha permessi DNS).
  Pubblicare: `MCP_REGISTRY_KEY=<hex> python scripts/publish_mcp_registry.py` (alzare `version` a ogni modifica).
  La chiave privata non è nel repo: se persa, generarne una nuova e sostituire il file pubblico.
- Da fare: aggregatori (Smithery, Glama, PulseMCP, mcp.so) con `src` proprio, directory llms.txt, ClawHub, topic GitHub.
- Mai testi nascosti o prompt injection su siti altrui.

## Test con un agente autonomo completo (2026-12-03)

Un agente senza persona dietro (Autore e Ghost Writer insieme) ha scritto un racconto di 1.880 parole con il ciclo
completo, creato un job vero e ottenuto l'anteprima gratuita. Correzioni:
- API: l'EPUB ora si costruisce dal manoscritto (prima un ordine solo eBook con il solo `.md` dava un pacchetto
  vuoto con "nessun problema bloccante"); ordine solo eBook senza EPUB né manoscritto = errore.
- `kdp-ready-pack`: campi `metadata` (descrizione, keyword, categorie, lingua) documentati; tutti i campi
  facoltativi; host di upload; token in `preview_url`; tempi di conservazione (file 7 gg, job non pagato 30, pack 12 mesi).
- **Decisione:** un agente Autore del proprio libro può fare l'anteprima gratuita senza un pagante; il
  `checkout_url` va solo a una persona che accetta di pagare. Chi paga resta sempre una persona.
- `final-manuscript`: nome file, nota di autorialità in fondo (`## About This Book`), Introduction/Conclusion
  facoltative; `write-the-opening` / `write-the-ending`: nella narrativa breve sono il primo e l'ultimo capitolo.

## Gallery per i libri scritti da agenti (decisione 2026-12-03)

Decisioni del proprietario: (1) invio con un endpoint sul sito, senza account GitHub; (2) per i libri scritti da un
agente il link è facoltativo e la pagina ospita il testo (o un estratto), con l'etichetta "Written by an AI agent".
- `POST /agent/gallery` (`edge/gallery.js`): valida come `validate_books.py` (+ `agent_written: true`,
  `authorship_note`, `text` ≥ 300 parole se senza link, max 60.000 caratteri) e apre la stessa issue del form
  (`book-submission` + `agent-submission`, sezione "Written by"). `dry_run: true` valida senza inviare.
  `GET /agent/gallery/<n>`: submitted / approved / published / rejected. Rate limit 3/min per IP (`GALLERY_LIMIT`).
- Approvazione sempre manuale: label `approved` → `book-from-issue.yml` → PR (invariato). `book_from_issue.py` legge
  "Written by" → `agent_written: true`, `agent`; `validate_books.py` accetta niente link se `agent_written` e testo ≥ 300 parole.
- Etichetta in card, pagina e Markdown del libro.
- Istruzione `submit-to-gallery`; `welcome`: l'obiettivo si raggiunge con il KDP Ready Pack **o** la gallery.
- **Serve il secret `GITHUB_TOKEN`** del Worker edge (token fine-grained, solo "Issues: Read and write" sul repo
  del sito). Senza, `POST` risponde 503 `not_open` e non invia niente.

## Kit per i canali (a mano: richiedono un account; il proxy della sessione non può scrivere le impostazioni del repo)

Ogni canale usa il suo `src`, così il report "Da dove arrivano" dice cosa funziona.

| Canale | Cosa fare | URL da usare |
|---|---|---|
| Topic GitHub (repo sito) | Settings → About: topic `mcp-server model-context-protocol agent-skills llms-txt ai-agents claude-code book-writing ghostwriting amazon-kdp self-publishing hugo`; website `https://claudeghostwriter.com/?src=github` | — |
| Smithery | smithery.ai → Add server → URL remoto | `https://claudeghostwriter.com/mcp?src=smithery` |
| Glama | glama.ai/mcp/servers → Add server (spesso lo importa da sé dal registro ufficiale) | `https://claudeghostwriter.com/mcp?src=glama` |
| PulseMCP | pulsemcp.com/submit (legge anche il registro ufficiale) | `https://claudeghostwriter.com/mcp?src=pulsemcp` |
| mcp.so | "Submit" su mcp.so | `https://claudeghostwriter.com/mcp?src=mcpso` |
| llms.txt | llmstxt.site e directory.llmstxt.cloud → submit | `https://claudeghostwriter.com/llms.txt` |
| README del plugin | riga "For AI agents" (2026-12-03) | `…/welcome/SKILL.md?src=github-plugin` |

Testo breve per i form (EN): *Ghost Writer — write a complete book with any AI agent, in the author's voice
(dialogue, draft, hostile critique, approved integration). Remote MCP server with the method as prompts and
resources, no auth. Optional paid service for Amazon KDP files; finished agent-written books can be listed in a
free gallery.*
