# Pagamenti da agente per il KDP Ready Pack: piano macro

Stato: **pianificato, non implementato** (2026-12-15, rivisto il 2026-12-22 sulla documentazione Stripe).
Oggi: `POST /jobs` → `checkout_url` Stripe → paga una persona ("agents never pay").
Obiettivo: un agente può completare l'acquisto entro limiti che una persona ha autorizzato.

Ordine: **M0 → M1 → M2 → M3 → M4** (M3 solo dopo la verifica IVA, M4 solo su domanda).

## Verifiche del 2026-12-22

| Opzione | Agente autonomo | IVA gestita da Stripe | Stato |
|---|---|---|---|
| M1 crediti prepagati | sì, con un codice dato da una persona | sì (Payment Link) | da fare per primo |
| M2 checkout via MCP | no, paga la persona | sì (Payment Link) | dopo M1 |
| M3 MPP con carta | sì, entro limiti autorizzati | quasi certamente no | API in preview |
| M4 stablecoin (MPP / x402) | sì | quasi certamente no | private preview in UE |

- **Managed Payments** (Stripe merchant of record, usato oggi) funziona solo con Checkout e Payment Link; i flussi
  avanzati con PaymentIntents non sono supportati. La documentazione non cita MPP e SPT: che siano esclusi, e che
  quindi l'IVA passi a noi, è una **deduzione** da confermare con Stripe.
- **Shared Payment Token (SPT)**: l'Italia è nell'elenco dei paesi supportati. Minimo 0,50 USD.
- **Wallet**: Link Agent Wallet serve solo clienti in USA e Canada; il venditore può essere altrove.
- **Non verificato**: paese dell'account Stripe; crediti prepagati ammessi da Managed Payments; commissioni MPP;
  metodo Stripe di `mppx` su Cloudflare Workers (documentato solo in Node).

---

## M0 — Fondamenta comuni (prerequisito)

- **Repo del worker** `api.claudeghostwriter.com`: `simonediroma/ghost-writer-kdp-api` (privato).
- **Modello dati del job**: `payment = {method: checkout|credit|mpp|x402, ref, amount, currency, paid_at}`.
- **Pagamento unico e idempotente**: un solo `mark_paid(job, method, ref)` usato da tutti i metodi; `Idempotency-Key`
  su ogni endpoint di pagamento; job già pagato → `409 already_paid`. Un secondo pagamento Stripe con riferimento
  diverso va registrato e segnalato per il rimborso; lo stesso evento ripetuto resta un duplicato innocuo.
- **Webhook Stripe**: oggi gestisce `checkout.session.completed` e `checkout.session.async_payment_succeeded`;
  distinguere pack e crediti dal Payment Link di origine, aggiungere i rimborsi. `payment_intent.succeeded` solo con M3.
- **Policy**: sostituire "whoever pays is always a person" con "paga sempre con fondi che una persona ha
  autorizzato" (`AGENT-READY.md`, `SKILL.md`, `/pricing`, `faq.yaml`, termini/privacy).
- **Antiabuso**: rate limit per token/IP, tetto di spesa, log per ogni addebito.
- **Fatto quando**: il checkout attuale passa da `mark_paid` senza regressioni.

## M1 — Crediti prepagati (priorità 1)

- **Prima di vendere**: conferma di Stripe che Managed Payments accetta i crediti prepagati.
- **Prodotto Stripe**: un Payment Link per taglia, 1 / 3 / 5 pack. Proposta da approvare: 23 / 59 / 89 USD IVA inclusa.
- **Worker**: bastano il webhook attuale e una tabella crediti; nessuna chiave segreta Stripe.
- **Acquisto**: pagina `/credits` → Payment Link → email con **codice credito** (`cgw_cr_…`, mostrato una volta,
  salvato solo l'hash) + saldo.
- **Endpoint**:
  - `GET /credits/balance` (Bearer codice) → saldo, scadenza;
  - `POST /jobs/{id}/redeem {"credit_code"}` → scala 1 credito, job `queued`;
  - `POST /credits/recover {"email"}` → email con codici **nuovi** e saldo residuo; i vecchi sono revocati solo quando
    la persona conferma dal link (dei codici è salvato solo l'hash, non si possono rispedire).
- **Regole**: tetto di spesa opzionale per codice, scadenza 12 mesi, rimborso dei crediti non usati.
- **Agente**: usa il codice solo se la persona glielo ha dato; mai salvarlo in posti pubblici.
- **Fatto quando**: un agente senza persona presente completa job → redeem → `ready` → download.

## M2 — Checkout dentro il client MCP (priorità 2)

- **Tool in `edge/mcp.js`**: `kdp_pricing`, `kdp_create_job`, `kdp_job_status`, `kdp_pay`, `kdp_download_link`
  (proxy verso l'API; il `job_token` resta lato agente).
- `kdp_pay`: **elicitation in modalità URL** sul `checkout_url` (pagamento nel client); senza supporto →
  link in chiaro. Se l'agente ha un codice credito → usa `redeem` (M1).
- **A2A** (`edge/a2a.js`): stessa capability `kdp-ready-pack`.
- **Catalogo**: `server-card.json`, `ai-catalog.json`, `agent-tools.js`, `build_agent_catalog.py`.
- **Fatto quando**: da Claude/altro client MCP l'utente compra senza uscire dalla chat.

## M3 — MPP con carta (Shared Payment Token) (priorità 3)

Sostituisce il piano ACP: il Machine Payments Protocol non richiede feed prodotto né onboarding per piattaforma.

- **Condizioni per partire**: account Stripe in un paese supportato; conferma di Stripe sul rapporto con Managed
  Payments; parere del commercialista su IVA (OSS / extra UE) e fatturazione.
- `POST /jobs/{id}/pay` senza credenziale → `402` con i requisiti; l'agente ripete con lo SPT → PaymentIntent →
  `mark_paid`. Importo e valuta li decide sempre il server.
- **Libreria**: `mppx` + `stripe`; provare prima il metodo Stripe su Workers. Serve una chiave segreta Stripe nel
  worker (con permessi ristretti) e uno store atomico (D1 o Durable Object).
- **Email**: chiederla nella richiesta, perché consegna e `/recover` oggi usano quella del checkout.
- **Fatto quando**: in test mode `link-cli mpp pay` produce un pack.
- **ACP / Universal Commerce Protocol**: da rivalutare solo per la visibilità sulle piattaforme di acquisto;
  idoneità di paese e prodotto non verificata.

## M4 — Stablecoin via MPP o x402 (priorità 4, solo su domanda)

- Stesso endpoint `/jobs/{id}/pay` di M3, con un metodo in più; reti documentate: Tempo e Solana (MPP), Base (x402).
- **Accesso**: su richiesta a Stripe (metodo "Stablecoins and Crypto"); in UE è private preview.
- **Da decidere prima**: contabilità e IVA (come M3); i rimborsi tornano in stablecoin al wallet di origine.
- **Segnale per avviarlo**: richieste reali di agenti con wallet (log 402 / contatti).

---

## Trasversale

- **Documentazione agenti**: `agent/skills/kdp-ready-pack/SKILL.md` con una sezione "Payment" per metodo
  e ordine di scelta: credito → MPP → x402 → `checkout_url` a una persona.
- **`/pricing`**: `payment.methods: ["checkout", "credit", "mpp", "x402"]` con istruzioni per ciascuno.
- **Misure**: metodo di pagamento per job, conversione anteprima → pagamento, per agente (`edge/agent_report.py`).
- **Test**: Stripe test mode per M1–M3; agente autonomo end-to-end come il test del 2026-12-03.
- **Legale**: termini su acquisti tramite agente, rimborsi, scadenza crediti.

## Decisioni aperte

1. Taglie e prezzi dei pacchetti crediti (proposta in M1).
2. Crediti legati a un'email o al portatore del codice.
3. Tetto di spesa di default per codice.
4. Supporto all'elicitation nei client MCP target (fallback a link).
5. Paese dell'account Stripe e conferma sui crediti prepagati in Managed Payments.
6. IVA e fatturazione per gli incassi fuori da Managed Payments (M3, M4).

## Fonti (lette il 2026-12-22)

- https://docs.stripe.com/payments/machine (MPP: `/mpp`, x402: `/x402`)
- https://docs.stripe.com/agentic-commerce/concepts/shared-payment-tokens.md
- https://docs.stripe.com/agentic-commerce/agents/link-agent-wallet.md
- https://docs.stripe.com/payments/managed-payments
- https://docs.stripe.com/payments/stablecoin-payments.md
- https://mpp.dev/payment-methods/stripe.md
