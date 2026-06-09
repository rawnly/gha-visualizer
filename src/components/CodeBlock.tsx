import { useMemo } from 'react'
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import powershell from 'highlight.js/lib/languages/powershell'
import python from 'highlight.js/lib/languages/python'
import yaml from 'highlight.js/lib/languages/yaml'

hljs.registerLanguage('bash', bash)
hljs.registerLanguage('powershell', powershell)
hljs.registerLanguage('python', python)
hljs.registerLanguage('yaml', yaml)

/** Map a GitHub Actions `shell:` value to a highlight.js language. */
function langForShell(shell?: string): string {
  if (!shell) return 'bash'
  const s = shell.toLowerCase()
  if (s.includes('pwsh') || s.includes('powershell')) return 'powershell'
  if (s.includes('python')) return 'python'
  if (s.includes('cmd')) return 'dos'
  return 'bash'
}

interface Props {
  code: string
  shell?: string
  /** override the detected language */
  language?: string
}

export function CodeBlock({ code, shell, language }: Props) {
  const lang = language ?? langForShell(shell)
  const html = useMemo(() => {
    try {
      return hljs.highlight(code, { language: lang }).value
    } catch {
      return hljs.highlightAuto(code).value
    }
  }, [code, lang])

  return (
    <pre className="hljs overflow-x-auto rounded-md border border-border-subtle bg-surface-muted px-2.5 py-2 text-[11px] leading-relaxed">
      <code
        className="font-mono"
        // highlight.js returns sanitised, escaped markup
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </pre>
  )
}
