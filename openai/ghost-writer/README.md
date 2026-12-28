# Ghost Writer for the OpenAI Plugin Directory (ChatGPT and Codex)

One skill and the public MCP server `https://claudeghostwriter.com/openai/mcp` (no sign-in, four tools that return text).
It is `/mcp` without the paid KDP Ready Pack: OpenAI allows no sale of digital services, direct or indirect. The texts of
the server are in `edge/openai.js`, its guides in `/openai/skills/`, built by `scripts/build_agent_catalog.py` from the same
source as the others. The build stops if a guide mentions the paid service again.
**Not submitted.** A person signs in, uploads, submits and publishes. This file is not part of the ZIP.

## Build and check

```bash
python3 openai/validate.py                                   # local checks
python3 openai/validate.py --live --zip /tmp/ghost-writer-openai-1.0.0.zip   # plus the live site, plus the ZIP
```

Nothing is sent and no login is needed. `ERROR` is wrong, `PENDING` waits for a person, exit code 0 means ready. Don't
commit the ZIP: the same files always give the same hash.

## Before the upload

- [ ] **Identity.** Replace `[NOME IDENTITA VERIFICATA]` (`author.name` and `developerName`) with the name verified in the
      OpenAI organization settings. The directory shows that name.
- [ ] **Project** with global data residency, and a user who is owner or has Apps Management Write.
- [ ] **Terms.** `content/terms.md` is a draft, so `/terms/` answers 404. Approve the text, resolve every
      `[DA APPROVARE SIMONE]`, then remove `draft: true`. The footer link appears by itself.
- [ ] **Video.** Replace `[VIDEO URL DA INSERIRE]` with a URL reviewers can open without signing in.
- [ ] **Texts** approved, including the Italian translation, which was written for this package.

## In the portal

1. https://platform.openai.com/plugins → **Upload new or existing plugin** → developer identity → the ZIP.
2. **MCPs** → **Connect**: URL `https://claudeghostwriter.com/openai/mcp`, no authentication.
3. Domain challenge: the portal shows a token. Put exactly that token, with nothing else and no final newline, in
   `static/.well-known/openai-apps-challenge`:
   ```bash
   printf '%s' 'TOKEN_FROM_THE_PORTAL' > static/.well-known/openai-apps-challenge
   ```
   Merge to `main`, wait for the deploy, check `curl -i https://claudeghostwriter.com/.well-known/openai-apps-challenge`
   (200, `text/plain`), then verify in the portal. Never commit a made-up token.
4. Wait for the tool and skill scans (up to 2 hours), run the test cases in ChatGPT and Codex, then submit once.

If the portal asks why each annotation is right (the documentation disagrees on whether it does):

| Tool | read-only | destructive | open world | Why |
|---|---|---|---|---|
| `read_welcome`, `list_instructions`, `read_instruction` | true | false | false | They only return text from the site's own closed catalog of guides. |
| `get_reading_path` | false | false | false | It returns guides and adds one record (goal, how the server was found, general reason) kept about 3 months. It deletes and overwrites nothing, and reaches nothing outside the site. |

## Assets

| Item | State |
|---|---|
| `assets/logo.png`, `assets/composer-icon.png` | 512 × 512 PNG, 7 KB, copies of `static/images/icon.png` |
| Dark variants | not included: the icon has its own dark disc |
| `brandColor` `#C2552D`, `brandColorDark` `#E7794F` | the accent colours of the site; the script checks the contrast |
| Video, identity, challenge token, terms | pending, see above |

The documentation asks for no screenshots.
