#!/usr/bin/env python3
"""
Report of AI agent activity on elchucharon.com and claudeghostwriter.com
(Workers Analytics Engine, dataset "agent_activity", written by edge/agents.js).

USAGE:
  CLOUDFLARE_ACCOUNT_ID=... CLOUDFLARE_API_TOKEN=... python edge/agent_report.py [--days 7] [--site elchucharon.com]
The token needs the "Account Analytics: Read" permission. Output: Markdown on stdout.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request

DATASET = "agent_activity"
# Columns: see the schema in edge/agents.js
SITE, KIND, AGENT, OPERATOR, RESOURCE, PATH, DETAIL = (f"blob{i}" for i in range(1, 8))
CLIENT = "blob11"  # identified agent (OAuth / auth.md)
SRC = "blob12"  # source channel (?src= or external Referer)
MCP_CLIENT = "blob13"  # MCP client from initialize clientInfo


def sql(account: str, token: str, query: str) -> list[dict]:
    req = urllib.request.Request(
        f"https://api.cloudflare.com/client/v4/accounts/{account}/analytics_engine/sql",
        data=query.encode(), method="POST", headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())["data"]


def table(rows: list[dict], cols: list[str]) -> str:
    if not rows:
        return "_no data_\n"
    out = ["| " + " | ".join(cols) + " |", "|" + "---|" * len(cols)]
    out += ["| " + " | ".join(str(r.get(c, "")) for c in cols) + " |" for r in rows]
    return "\n".join(out) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--site", default="")
    args = ap.parse_args()
    account, token = os.environ.get("CLOUDFLARE_ACCOUNT_ID"), os.environ.get("CLOUDFLARE_API_TOKEN")
    if not account or not token:
        print("CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are required (Account Analytics: Read).", file=sys.stderr)
        return 1

    where = f"timestamp > NOW() - INTERVAL '{args.days}' DAY"
    if args.site:
        where += f" AND {SITE} = '{args.site.replace(chr(39), '')}'"
    q = lambda select, extra="", group="", order="hits DESC", limit=50: sql(account, token,
        f"SELECT {select}, SUM(_sample_interval) AS hits FROM {DATASET} WHERE {where} {extra} "
        f"{'GROUP BY ' + group if group else ''} ORDER BY {order} LIMIT {limit}")

    print(f"# Agent activity — last {args.days} days{' — ' + args.site if args.site else ''}\n")

    print("## Who arrives\n")
    print(table(q(f"{SITE} AS site, {KIND} AS kind, {AGENT} AS agent, {OPERATOR} AS operator",
                  group="site, kind, agent, operator"), ["site", "kind", "agent", "operator", "hits"]))

    print("## Where they come from (channel: ?src= or Referer)\n")
    print(table(q(f"{SITE} AS site, {SRC} AS src, {KIND} AS kind, {AGENT} AS agent",
                  extra=f"AND {SRC} != ''", group="site, src, kind, agent"), ["site", "src", "kind", "agent", "hits"]))

    print("## What agents read\n")
    print(table(q(f"{SITE} AS site, {RESOURCE} AS resource, {DETAIL} AS detail",
                  extra=f"AND {KIND} != 'human' AND {RESOURCE} IN ('welcome', 'instruction', 'catalog', 'llms', 'markdown', 'file')",
                  group="site, resource, detail"), ["site", "resource", "detail", "hits"]))

    print("## Agent searches (/.well-known/search)\n")
    print(table(q(f"{SITE} AS site, {AGENT} AS agent, {DETAIL} AS query", extra=f"AND {RESOURCE} = 'search'",
                  group="site, agent, query"), ["site", "agent", "query", "hits"]))

    print("## MCP and A2A calls\n")
    print(table(q(f"{SITE} AS site, {AGENT} AS agent, {DETAIL} AS calls", extra=f"AND {RESOURCE} IN ('mcp', 'a2a')",
                  group="site, agent, calls"), ["site", "agent", "calls", "hits"]))

    print("## MCP clients (clientInfo), errors and latency\n")
    print(table(q(f"{SITE} AS site, {MCP_CLIENT} AS client, SUM(double5 * _sample_interval) AS errors, "
                  f"ROUND(SUM(double4 * _sample_interval) / SUM(_sample_interval)) AS avg_ms",
                  extra=f"AND {RESOURCE} = 'mcp' AND {MCP_CLIENT} != ''", group="site, client"),
                ["site", "client", "hits", "errors", "avg_ms"]))

    print("## MCP tools: errors and latency\n")
    print(table(q(f"{SITE} AS site, {DETAIL} AS calls, SUM(double5 * _sample_interval) AS errors, "
                  f"ROUND(SUM(double4 * _sample_interval) / SUM(_sample_interval)) AS avg_ms",
                  extra=f"AND {RESOURCE} = 'mcp' AND {DETAIL} LIKE 'tools/call%'", group="site, calls"),
                ["site", "calls", "hits", "errors", "avg_ms"]))

    print("## Actions (chapter proposals, KDP requests)\n")
    print(table(q(f"{SITE} AS site, {KIND} AS kind, {AGENT} AS agent, {DETAIL} AS action, double2 AS status",
                  extra=f"AND {RESOURCE} = 'action'", group="site, kind, agent, action, status"),
                ["site", "kind", "agent", "action", "status", "hits"]))

    print("## Identified agents (OAuth / auth.md, optional)\n")
    print(table(q(f"{SITE} AS site, {CLIENT} AS client, {AGENT} AS agent, {RESOURCE} AS resource",
                  extra=f"AND {CLIENT} != ''", group="site, client, agent, resource"),
                ["site", "client", "agent", "resource", "hits"]))

    print("## Registrations and tokens issued\n")
    print(table(q(f"{SITE} AS site, {DETAIL} AS step", extra=f"AND {RESOURCE} = 'auth'", group="site, step"),
                ["site", "step", "hits"]))

    print("## Path per agent (welcome → instructions → action)\n")
    rows = q(f"{SITE} AS site, {AGENT} AS agent, "
             f"SUM(IF({RESOURCE} = 'welcome', _sample_interval, 0)) AS welcome, "
             f"SUM(IF({RESOURCE} = 'instruction', _sample_interval, 0)) AS instructions, "
             f"SUM(IF({RESOURCE} IN ('mcp', 'a2a'), _sample_interval, 0)) AS mcp, "
             f"SUM(IF({RESOURCE} = 'action', _sample_interval, 0)) AS actions",
             extra=f"AND {KIND} != 'human'", group="site, agent")
    print(table(rows, ["site", "agent", "welcome", "instructions", "mcp", "actions", "hits"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
