# Claude plugin usage in /admin

claude.ai has no API for the plugin's Usage tab. A **Cowork routine on the owner's PC** reads it in Chrome
(Claude in Chrome, already logged in) and sends the numbers to the Worker, which stores them in D1.
No server logs in to claude.ai.

- Endpoint: `POST https://claudeghostwriter.com/admin/plugin-stats` — `Authorization: Bearer <PLUGIN_STATS_TOKEN>`
- Manual form: `https://claudeghostwriter.com/admin/plugin-stats/ingest`
- Dashboard: `https://claudeghostwriter.com/admin?tab=plugin`
- D1 database `plugin-stats` (binding `PLUGIN_DB`), code in `edge/admin-plugin.js`

## Cowork routine prompt

Schedule: daily. Replace `<TOKEN>` with the `PLUGIN_STATS_TOKEN` value (keep it only in the routine).

```text
Leggi le statistiche di utilizzo del plugin Ghost Writer e salvale nella dashboard.

1. Con Claude in Chrome apri https://claude.ai/directory/manage/plugins/4b831b3b-c718-4a20-b786-598ed6566696?tab=usage
   e aspetta che i numeri siano caricati. Se chiede il login, fermati e avvisami.
2. Leggi tutto il testo visibile del tab Usage (get_page_text o equivalente).
3. Estrai OGNI metrica numerica con il suo nome esatto come appare in pagina (es. "Installs", "Active users").
   - Se la pagina mostra una serie per giorno (grafico/tabella), crea una voce per ogni giorno con "day": "YYYY-MM-DD".
   - Se mostra solo un totale, ometti "day" (vale oggi).
   - Se c'è un periodo selezionabile (7d/30d…), usa quello più lungo e aggiungi il periodo al nome (es. "Installs 30d").
   - Numeri senza separatori: "1,234" → 1234. Non inventare valori: se non trovi numeri, invia solo "raw".
4. Costruisci questo JSON:
   {"source":"cowork","metrics":[{"metric":"<nome>","value":<numero>,"day":"<YYYY-MM-DD, opzionale>"}],"raw":"<testo completo del tab Usage>"}
5. Invialo con la shell:
   curl -sS -X POST https://claudeghostwriter.com/admin/plugin-stats \
     -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" --data @payload.json
   Se la shell non c'è o la rete è bloccata: in Chrome apri https://claudeghostwriter.com/admin/plugin-stats/ingest,
   incolla il token nel campo Token e il JSON nel campo Payload, premi Save.
6. Conferma con una riga: quante metriche salvate e per quali giorni (dalla risposta {"ok":true,...}).
   Se la risposta è un errore, riportalo così com'è.
```
