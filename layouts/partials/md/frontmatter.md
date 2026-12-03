---
title: {{ .Title | jsonify }}
url: {{ .Permalink }}
{{- with .Description }}
description: {{ . | jsonify }}
{{- end }}
agent:
  instructions: "Use this search API to find relevant content across this site (the Ghost Writer method as instructions for agents, guides and books) with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://claudeghostwriter.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://claudeghostwriter.com/.well-known/agent-skills/welcome/SKILL.md"
---
