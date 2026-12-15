# Pagamenti da agente per il KDP Ready Pack: piano macro

Stato: **pianificato, non implementato** (2026-12-15).
Oggi: `POST /jobs` → `checkout_url` Stripe → paga una persona ("agents never pay").
Obiettivo: un agente può completare l'acquisto entro limiti che una persona ha autorizzato.

Ordine: **M0 → M1 + M2 in parallelo → M3 → M4** (M4 solo su domanda).

---

## M0 — Fondamenta comuni (prerequisito)

- **Repo del worker** `api.claudeghostwriter.com` agganciato alla sessione (oggi non è in nessuno dei due repo).
- **Modello dati del job**: `payment = {method: checkout|credit|acp|x402, ref, amount, currency, paid_at}`.
- **Pagamento unico e idempotente**: un solo `mark_paid(job, method, ref)` usato da tutti i metodi; `Idempotency-Key`
  su ogni endpoint di pagamento; doppio pagamento → `409 already_paid`.
- **Webhook Stripe unificato** (`checkout.session.completed`, `payment_intent.succeeded`, rimborsi).
- **Policy**: sostituire "whoever pays is always a person" con "paga sempre con fondi che una persona ha
  autorizzato" (`AGENT-READY.md`, `SKILL.md`, `/pricing`, `faq.yaml`, termini/privacy).
- **Antiabuso**: rate limit per token/IP, tetto di spesa, log per ogni addebito.
- **Fatto quando**: il checkout attuale passa da `mark_paid` senza regressioni.

## M1 — Crediti prepagati (priorità 1)

- **Prodotto Stripe**: pacchetti 1 / 3 / 5 pack (prezzo per pack scontato sui multipli).
- **Acquisto**: pagina `/credits` → Checkout → email con **codice credito** (`cgw_cr_…`, mostrato una volta,
  salvato solo l'hash) + saldo.
- **Endpoint**:
  - `GET /credits/balance` (Bearer codice) → saldo, scadenza;
  - `POST /jobs/{id}/redeem {"credit_code"}` → scala 1 credito, job `queued`;
  - `POST /credits/recover {"email"}` → rimanda i codici (stesso schema di `/recover`).
- **Regole**: tetto di spesa opzionale per codice, scadenza 12 mesi, rimborso dei crediti non usati.
- **Agente**: usa il codice solo se la persona glielo ha dato; mai salvarlo in posti pubblici.
- **Fatto quando**: un agente senza persona presente completa job → redeem → `ready` → download.

## M2 — Checkout dentro il client MCP (priorità 1, in parallelo)

- **Tool in `edge/mcp.js`**: `kdp_pricing`, `kdp_create_job`, `kdp_job_status`, `kdp_pay`, `kdp_download_link`
  (proxy verso l'API; il `job_token` resta lato agente).
- `kdp_pay`: **elicitation in modalità URL** sul `checkout_url` (pagamento nel client); senza supporto →
  link in chiaro. Se l'agente ha un codice credito → usa `redeem` (M1).
- **A2A** (`edge/a2a.js`): stessa capability `kdp-ready-pack`.
- **Catalogo**: `server-card.json`, `ai-catalog.json`, `agent-tools.js`, `build_agent_catalog.py`.
- **Fatto quando**: da Claude/altro client MCP l'utente compra senza uscire dalla chat.

## M3 — Stripe Agentic Commerce (ACP + Shared Payment Token) (priorità 2)

- **Verifica**: idoneità dell'account Stripe ad Agentic Commerce e piattaforme supportate.
- **Feed prodotto** ACP (KDP Ready Pack, prezzo, disponibilità, termini).
- **Endpoint checkout ACP** (create / update / complete) mappati sui job; `complete` riceve lo
  **Shared Payment Token** → PaymentIntent → `mark_paid`.
- **Vincolo**: lo SPT è limitato a importo/merchant/scadenza decisi dalla piattaforma; nessun dato di carta da noi.
- **Onboarding** sulle piattaforme di agenti (iniziando da quelle già integrate con Stripe).
- **Fatto quando**: un acquisto end-to-end in test mode da una piattaforma ACP produce un pack.

## M4 — x402 (priorità 3, solo su domanda)

- `POST /jobs/{id}/pay` senza credenziali → `402` con requisiti x402 (importo, rete, indirizzo).
- Verifica e regolamento via facilitator; header `X-PAYMENT` → `mark_paid`.
- **Da decidere prima**: rete e stablecoin, facilitator, contabilità/IVA su incassi crypto, rimborsi.
- **Segnale per avviarlo**: richieste reali di agenti con wallet (log 402 / contatti).

---

## Trasversale

- **Documentazione agenti**: `agent/skills/kdp-ready-pack/SKILL.md` con una sezione "Payment" per metodo
  e ordine di scelta: credito → ACP → x402 → `checkout_url` a una persona.
- **`/pricing`**: `payment.methods: ["checkout", "credit", "acp", "x402"]` con istruzioni per ciascuno.
- **Misure**: metodo di pagamento per job, conversione anteprima → pagamento, per agente (`edge/agent_report.py`).
- **Test**: Stripe test mode per M1–M3; agente autonomo end-to-end come il test del 2026-12-03.
- **Legale**: termini su acquisti tramite agente, rimborsi, scadenza crediti.

## Decisioni aperte

1. Taglie e sconti dei pacchetti crediti.
2. Crediti legati a un'email o al portatore del codice.
3. Tetto di spesa di default per codice.
4. Supporto all'elicitation nei client MCP target (fallback a link).
5. Idoneità ACP dell'account Stripe.
