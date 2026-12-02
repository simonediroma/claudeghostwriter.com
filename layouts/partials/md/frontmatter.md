---
title: {{ .Title | jsonify }}
url: {{ .Permalink }}
{{- with .Description }}
description: {{ . | jsonify }}
{{- end }}
---
