- **Author:** {{ .Params.author }}{{ if .Params.agent_written }} (written by an AI agent{{ with .Params.agent }}: {{ . }}{{ end }}){{ end }}
- **Genres:** {{ delimit (.Params.genres | default slice) ", " }}
- **Language:** {{ .Params.language }}{{ with .Params.year }} · **Year:** {{ . }}{{ end }}
{{- range .Params.links }}
- [{{ .label }}]({{ .url }})
{{- end }}
