{{ partial "md/frontmatter.md" . }}
# {{ .Title }}

{{ .RawContent }}
{{ range .RegularPages.ByWeight }}
- [{{ .Title }}]({{ .Permalink }}){{ with .Description }}: {{ . }}{{ end }}
{{- end }}
