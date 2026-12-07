#!/usr/bin/env python3
"""
Report delle attività degli agenti AI su elchucharon.com e claudeghostwriter.com
(Workers Analytics Engine, dataset "agent_activity", scritto da edge/agents.js).

USO:
  CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... python edge/agent_report.py [--days 7] [--site elchucharon.com]
  ... python edge/agent_report.py --telemetry [--days 30]   # funnel del plugin (dataset "plugin_telemetry", edge/telemetry.js)
Il token serve con il permesso "Account Analytics: Read". Output: Markdown su stdout.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request

DATASET = "agent_activity"
# Colonne: vedi lo schema in edge/agents.js
SITE, KIND, AGENT, OPERATOR, RESOURCE, PATH, DETAIL = (f"blob{i}" for i in range(1, 8))
CLIENT = "blob11"  # agente identificato (OAuth / auth.md)
SRC = "blob12"  # canale di provenienza (?src= o Referer esterno)


def sql(account: str, token: str, query: str) -> list[dict]:
    req = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{account}/analytics_engine/sql",
        data=query.encode(), method="POST", headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())["data"]


def table(rows: list[dict], cols: list[str]) -> str:
    if not rows:
        return "_nessun dato_\n"
    out = ["| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    out += ["| " + " | ".join(str(r.get(c, "")) for c in cols) + " |" for r in rows]
    return "\n".join(out) + "\n"


FUNNEL = ["onboarding_done", "chapter_complete", "review_done", "finish_started", "manuscript_final",
          "export", "kdp_started", "site_built", "podcast_built", "gallery_submitted"]


def telemetry(account: str, token: str, days: int) -> int:
    """Funnel del plugin: quanti progetti (id distinti) arrivano a ogni passo. Ping facoltativi, campionati."""
    where = f"timestamp > NOW() - INTERVAL '{days}' DAY"
    rows = {r["event"]: r for r in sql(account, token,
        f"SELECT blob1 AS event, COUNT(DISTINCT blob3) AS projects, SUM(_sample_interval) AS pings "
        f"FROM plugin_telemetry WHERE {where} GROUP BY event")}
    print(f"# Funnel del plugin — ultimi {days} giorni\n")
    base = int(rows.get("onboarding_done", {}).get("projects", 0) or 0)
    out = []
    for e in FUNNEL:
        n = int(rows.get(e, {}).get("projects", 0) or 0)
        out.append({"step": e, "projects": n, "pings": rows.get(e, {}).get("pings", 0),
                    "of_onboarded": f"{100 * n / base:.0f}%" if base else "-"})
    print(table(out, ["step", "projects", "pings", "of_onboarded"]))
    print("## Capitoli completati (quanti progetti arrivano al capitolo n)\n")
    print(table(sql(account, token,
        f"SELECT double2 AS chapter, COUNT(DISTINCT blob3) AS projects FROM plugin_telemetry "
        f"WHERE {where} AND blob1 = 'chapter_complete' GROUP BY chapter ORDER BY chapter LIMIT 50"), ["chapter", "projects"]))
    print("## Versioni, preset e lingue\n")
    print(table(sql(account, token,
        f"SELECT blob2 AS version, blob4 AS preset, blob5 AS lang, COUNT(DISTINCT blob3) AS projects FROM plugin_telemetry "
        f"WHERE {where} GROUP BY version, preset, lang ORDER BY projects DESC LIMIT 30"), ["version", "preset", "lang", "projects"]))
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--site", default="")
    ap.add_argument("--telemetry", action="store_true", help="funnel del plugin invece del registro agenti")
    args = ap.parse_args()
    account, token = os.environ.get("CLOUDFLARE_ACCOUNT_ID"), os.environ.get("CLOUDFLARE_API_TOKEN")
    if not account or not token:
        print("Servono CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN (Account Analytics: Read).", file=sys.stderr)
        return 1
    if args.telemetry:
        return telemetry(account, token, args.days)

    where = f"timestamp > NOW() - INTERVAL '{args.days}' DAY"
    if args.site:
        where += f" AND {SITE} = '{args.site.replace(chr(39), '')}'"
    q = lambda select, extra="", group="", order="hits DESC", limit=50: sql(account, token,
        f"SELECT {select}, SUM(_sample_interval) AS hits FROM {DATASET} WHERE {where} {extra} "
        f"{'GROUP BY ' + group if group else ''} ORDER BY {order} LIMIT {limit}")

    print(f"# Attività degli agenti — ultimi {args.days} giorni{' — ' + args.site if args.site else ''}\n")

    print("## Chi arriva\n")
    print(table(q(f"{SITE} AS site, {KIND} AS kind, {AGENT} AS agent, {OPERATOR} AS operator",
                  group="site, kind, agent, operator"), ["site", "kind", "agent", "operator", "hits"]))

    print("## Da dove arrivano (canale: ?src= o Referer)\n")
    print(table(q(f"{SITE} AS site, {SRC} AS src, {KIND} AS kind, {AGENT} AS agent",
                  extra=f"AND {SRC} != ''", group="site, src, kind, agent"), ["site", "src", "kind", "agent", "hits"]))

    print("## Cosa leggono gli agenti\n")
    print(table(q(f"{SITE} AS site, {RESOURCE} AS resource, {DETAIL} AS detail",
                  extra=f"AND {KIND} NOT IN ('human', 'scanner') AND {RESOURCE} IN ('welcome', 'instruction', 'catalog', 'llms', 'markdown', 'file')",
                  group="site, resource, detail"), ["site", "resource", "detail", "hits"]))

    print("## Ricerche degli agenti (/.well-known/search)\n")
    print(table(q(f"{SITE} AS site, {AGENT} AS agent, {DETAIL} AS query", extra=f"AND {RESOURCE} = 'search'",
                  group="site, agent, query"), ["site", "agent", "query", "hits"]))

    print("## Chiamate MCP e A2A\n")
    print(table(q(f"{SITE} AS site, {AGENT} AS agent, {DETAIL} AS calls", extra=f"AND {RESOURCE} IN ('mcp', 'a2a')",
                  group="site, agent, calls"), ["site", "agent", "calls", "hits"]))

    print("## Azioni (proposte di capitolo, richieste KDP)\n")
    print(table(q(f"{SITE} AS site, {KIND} AS kind, {AGENT} AS agent, {DETAIL} AS action, double2 AS status",
                  extra=f"AND {RESOURCE} = 'action'", group="site, kind, agent, action, status"),
                ["site", "kind", "agent", "action", "status", "hits"]))

    print("## Gallery (invii dal form web e dagli agenti) e badge\n")
    print(table(q(f"{SITE} AS site, {RESOURCE} AS resource, {KIND} AS kind, {DETAIL} AS detail, {SRC} AS src",
                  extra=f"AND {RESOURCE} IN ('gallery', 'badge')", group="site, resource, kind, detail, src"),
                ["site", "resource", "kind", "detail", "src", "hits"]))

    print("## Scanner di vulnerabilità (bloccabili con la regola WAF)\n")
    print(table(q(f"{SITE} AS site, {PATH} AS path", extra=f"AND {KIND} = 'scanner'", group="site, path", limit=20),
                ["site", "path", "hits"]))

    print("## Agenti identificati (OAuth / auth.md, facoltativo)\n")
    print(table(q(f"{SITE} AS site, {CLIENT} AS client, {AGENT} AS agent, {RESOURCE} AS resource",
                  extra=f"AND {CLIENT} != ''", group="site, client, agent, resource"),
                ["site", "client", "agent", "resource", "hits"]))

    print("## Registrazioni e token emessi\n")
    print(table(q(f"{SITE} AS site, {DETAIL} AS step", extra=f"AND {RESOURCE} = 'auth'", group="site, step"),
                ["site", "step", "hits"]))

    print("## Percorso per agente (welcome → istruzioni → azione)\n")
    rows = q(f"{SITE} AS site, {AGENT} AS agent, "
             f"SUM(IF({RESOURCE} = 'welcome', _sample_interval, 0)) AS welcome, "
             f"SUM(IF({RESOURCE} = 'instruction', _sample_interval, 0)) AS instructions, "
             f"SUM(IF({RESOURCE} IN ('mcp', 'a2a'), _sample_interval, 0)) AS mcp, "
             f"SUM(IF({RESOURCE} = 'action', _sample_interval, 0)) AS actions",
             extra=f"AND {KIND} NOT IN ('human', 'scanner')", group="site, agent")
    print(table(rows, ["site", "agent", "welcome", "instructions", "mcp", "actions", "hits"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
