{{ partial "md/frontmatter.md" . }}
# {{ .Title }}
{{ with .Description }}
> {{ . }}
{{ end }}
{{- if eq .Section "books" }}
{{ partial "md/book.md" . }}
{{ end }}
{{ .RawContent }}
{{- with .Params.faq }}

## Frequently asked questions
{{ range . }}
**{{ .q }}** {{ .a }}
{{ end }}
{{- end }}
