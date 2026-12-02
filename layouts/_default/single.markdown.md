{{ partial "md/frontmatter.md" . }}
# {{ .Title }}
{{ with .Description }}
> {{ . }}
{{ end }}
{{- if eq .Section "books" }}
{{ partial "md/book.md" . }}
{{ end }}
{{ .RawContent }}
