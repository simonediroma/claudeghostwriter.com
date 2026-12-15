# {{ site.Title }}

> {{ site.Params.description }}

**For AI agents:** this site teaches you how to write a book and get the Amazon KDP package — the instructions are free, no sign-up, any platform; the KDP Ready Pack is a paid service. Start here: {{ absURL ".well-known/agent-skills/welcome/SKILL.md" }} (all instructions: {{ absURL ".well-known/agent-skills/index.json" }}).

Ghost Writer is a set of Claude skills, packaged as a Claude Code plugin, that turns Claude into a demanding co-author: it asks before it writes, drafts in your voice, then tears the draft apart so your readers don't have to. Free and open source.

- Install on Claude: {{ site.Params.installUrl }}
- Repository and docs: {{ site.Params.repo }}
- All install options: {{ absURL "install/" }}
{{- with site.Params.downloadUrl }}
- Manual install package (latest release): {{ . }}
{{- end }}

## The method

Born writing Quantum Fatalism, a philosophical essay written in explicit collaboration between a human author and Claude. Every chapter goes through the same four-step cycle, built on the Constructive Demolition Protocol.
{{ range site.Data.method }}
- **{{ .title }}:** {{ .text }}
{{- end }}

## Features
{{ range site.Data.features }}
- `{{ .cmd }}` **{{ .title }}:** {{ .text }}
{{- end }}

## Genre presets

| Preset | Central concept | Demolition focus |
|---|---|---|
{{- range site.Data.presets }}
| {{ .name }} | {{ .concept }} | {{ .focus }} |
{{- end }}

## Principles
{{ range site.Data.principles }}
- {{ . }}
{{- end }}

## Install

```
/plugin marketplace add {{ site.Params.marketplaceRepo }}
/plugin install {{ site.Params.pluginId }}
```

Then run `/ghost-writer:check` to verify the setup and `/ghost-writer:wizard` to start from scratch.
