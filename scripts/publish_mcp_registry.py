#!/usr/bin/env python3
"""
Publish agent/registry/server.json to the official MCP Registry (registry.modelcontextprotocol.io)
under the namespace com.claudeghostwriter/*, proving domain ownership over HTTP.

The public key is served at https://claudeghostwriter.com/.well-known/mcp-registry-auth
("v=MCPv1; k=ed25519; p=<base64>"). The private key (hex, 32 bytes) never goes in the repo:

  MCP_REGISTRY_KEY=<hex> python scripts/publish_mcp_registry.py

To publish a change, bump "version" in server.json first (the registry refuses a version it already has).
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

REGISTRY = "https://registry.modelcontextprotocol.io"
DOMAIN = "claudeghostwriter.com"
SERVER = Path(__file__).resolve().parent.parent / "agent" / "registry" / "server.json"


def post(path: str, body: dict, token: str = "") -> dict:
    headers = {"Content-Type": "application/json", "User-Agent": "ghost-writer-registry-publisher"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(REGISTRY + path, data=json.dumps(body).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        sys.exit(f"{path}: HTTP {e.code} {e.read().decode(errors='replace')[:500]}")


def main() -> None:
    key = os.environ.get("MCP_REGISTRY_KEY", "").strip()
    if not key:
        sys.exit("Set MCP_REGISTRY_KEY (hex private key matching /.well-known/mcp-registry-auth).")
    sk = Ed25519PrivateKey.from_private_bytes(bytes.fromhex(key))
    ts = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    auth = post("/v0/auth/http", {"domain": DOMAIN, "timestamp": ts, "signed_timestamp": sk.sign(ts.encode()).hex()})
    token = auth.get("registry_token") or sys.exit(f"No token: {auth}")
    res = post("/v0/publish", json.loads(SERVER.read_text()), token)
    print(json.dumps(res, indent=2)[:2000])


if __name__ == "__main__":
    main()
