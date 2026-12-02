- **Author:** {{ .Params.author }}
- **Genres:** {{ delimit (.Params.genres | default slice) ", " }}
- **Language:** {{ .Params.language }}{{ with .Params.year }} · **Year:** {{ . }}{{ end }}
{{- range .Params.links }}
- [{{ .label }}]({{ .url }})
{{- end }}
