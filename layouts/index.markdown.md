{{ partial "md/frontmatter.md" . }}
{{ partial "md/home-body.md" . }}

## Guides
{{ range (where site.RegularPages "Section" "guides").ByWeight }}
- [{{ .Title }}]({{ .Permalink }}): {{ .Description }}
{{- end }}

## Gallery

Books written with Ghost Writer. Add yours with `/ghost-writer:gallery`.
{{ range (where site.RegularPages "Section" "books").ByDate.Reverse }}
- [{{ .Title }}]({{ .Permalink }}) by {{ .Params.author }}: {{ .Description }}
{{- end }}

## KDP Ready Pack
{{ with site.GetPage "/kdp-ready-pack" }}
[{{ .Title }}]({{ .Permalink }}): {{ .Description }}
{{ end }}
